import argparse
import json
import sys
import time
from collections import Counter
from datetime import date, datetime, timedelta
from pathlib import Path

from playwright.sync_api import sync_playwright

DASHBOARD_URL = "https://bigdata.myoas.com/datav/displayShare/189845?shareType=tt"
WIDGET_PATH = "getShareChartDisplayData/2552364"
ROOT = Path(__file__).resolve().parents[1] / ".local" / "bigdata"
PROFILE_DIR = ROOT / "profile"
OUT_DIR = ROOT / "probe"
KEEP_HEADERS = ("authorization", "content-type", "lang", "accept")
MAX_PAGES = 50

EXPECTED_FIELDS = {
    "is_failure_code",
    "failure_name",
    "fault_date",
    "TryO9LdLroC9LjTX",
    "sys_code",
    "GNTYTD7nSlk0AXF0",
    "rpt_user",
    "fault_code",
    "device_code",
    "device_name",
    "fault_describe",
    "exe_user",
    "ques_name",
    "reason_name",
    "solution_name",
    "pending_memo",
    "workshop",
    "sum(accept_time)",
    "sum(fault_time)",
}

FETCH_JS = """async ({url, headers, body}) => {
  const r = await fetch(url, {method: "POST", headers, body, credentials: "include"});
  return {status: r.status, text: await r.text()};
}"""


def parse_args():
    p = argparse.ArgumentParser(description="Probe Table Detail BI (read-only).")
    p.add_argument("--days", type=int, default=None, help="Ambil N hari terakhir (termasuk hari ini). Kosong = ikut filter dashboard.")
    p.add_argument("--page-size", type=int, default=100, help="Ukuran halaman. Pakai angka kecil (mis. 20) untuk menguji paging.")
    p.add_argument("--wait", type=int, default=600, help="Batas tunggu (detik) sampai data dashboard termuat.")
    p.add_argument("--order-by", default="fault_code", help="Kolom urutan untuk paging. Isi 'keep' untuk memakai urutan bawaan dashboard.")
    return p.parse_args()


def build_body(base, page_no, page_size, start, end, order_by="keep"):
    body = json.loads(json.dumps(base))
    body["page"] = page_no
    body["pageSize"] = page_size
    if order_by and order_by != "keep":
        body["orders"] = [{"column": order_by, "direction": "asc", "sortTime": int(time.time() * 1000)}]
    if start and end:
        for f in body.get("sqlFilterBoList", []):
            if f.get("visualType") == "date":
                if f.get("operator") == ">=":
                    f["value"] = start
                elif f.get("operator") == "<=":
                    f["value"] = end
    return body


def fetch_page(page, url, headers, body):
    res = page.evaluate(FETCH_JS, {"url": url, "headers": headers, "body": json.dumps(body)})
    if res["status"] != 200:
        raise RuntimeError(f"HTTP {res['status']} dari endpoint data (sesi mungkin habis).")
    try:
        data = json.loads(res["text"])
    except ValueError:
        raise RuntimeError("Response bukan JSON (kemungkinan halaman login).")
    payload = data.get("payload") if isinstance(data, dict) else None
    if not isinstance(payload, dict) or "resultList" not in payload:
        info = {k: data[k] for k in ("code", "message", "msg") if isinstance(data, dict) and k in data}
        keys = list(data.keys()) if isinstance(data, dict) else type(data).__name__
        raise RuntimeError(f"Struktur response tidak sesuai. keys={keys} info={info}")
    return payload


def collect(page, url, headers, base, page_size, start, end, order_by):
    rows = []
    total = None
    first_keys = set()
    page_no = 1
    while True:
        payload = fetch_page(page, url, headers, build_body(base, page_no, page_size, start, end, order_by))
        total = payload.get("totalCount")
        batch = payload.get("resultList") or []
        print(f"  halaman {page_no}: {len(batch)} baris (totalCount={total})")
        if not batch:
            break
        marker = batch[0].get("fault_code")
        if marker in first_keys:
            raise RuntimeError(f"Halaman {page_no} mengulang halaman sebelumnya. Paging tidak bekerja, dihentikan.")
        first_keys.add(marker)
        rows.extend(batch)
        if total is not None and len(rows) >= total:
            break
        page_no += 1
        if page_no > MAX_PAGES:
            raise RuntimeError(f"Melewati batas {MAX_PAGES} halaman. Hasil dianggap tidak lengkap.")
    return rows, total


def summarize(rows, total):
    print("\n=== RINGKASAN ===")
    print(f"baris diambil : {len(rows)}")
    print(f"totalCount    : {total}")
    print(f"lengkap       : {'YA' if total == len(rows) else 'TIDAK (jumlah tidak cocok)'}")
    if not rows:
        return
    seen = set()
    for r in rows:
        seen.update(r.keys())
    print(f"kolom         : {len(seen)} ditemukan")
    print(f"  hilang dari yang diharapkan : {sorted(EXPECTED_FIELDS - seen) or '-'}")
    print(f"  kolom baru tak dikenal      : {sorted(seen - EXPECTED_FIELDS) or '-'}")

    codes = [r.get("fault_code") for r in rows]
    empty = sum(1 for c in codes if c in (None, ""))
    counts = Counter(c for c in codes if c not in (None, ""))
    dups = {c: n for c, n in counts.items() if n > 1}
    print(f"fault_code    : kosong={empty}, unik={len(counts)}, duplikat={len(dups)}")
    for c, n in list(dups.items())[:5]:
        same = [r for r in rows if r.get("fault_code") == c]
        differ = sorted({k for k in same[0] if any(s.get(k) != same[0].get(k) for s in same)})
        print(f"  {c} muncul {n}x, kolom yang beda: {differ}")

    dates = sorted(str(r.get("fault_date")) for r in rows if r.get("fault_date"))
    if dates:
        print(f"fault_date    : {dates[0]}  s/d  {dates[-1]}")

    for name in ("sum(fault_time)", "sum(accept_time)"):
        vals = [r[name] for r in rows if isinstance(r.get(name), (int, float))]
        if vals:
            neg = sum(1 for v in vals if v < 0)
            print(f"{name:<16}: min={min(vals)} max={max(vals)} negatif={neg}")

    for name, label in (("TryO9LdLroC9LjTX", "DT Status"), ("GNTYTD7nSlk0AXF0", "DM Area"), ("workshop", "workshop")):
        top = Counter(str(r.get(name)) for r in rows).most_common(8)
        print(f"{label:<13} : {top}")


def main():
    args = parse_args()
    start = end = None
    if args.days:
        end_d = date.today()
        start_d = end_d - timedelta(days=args.days - 1)
        start, end = start_d.isoformat(), end_d.isoformat()
        print(f"Rentang tanggal dipaksa: {start} s/d {end}")
    else:
        print("Rentang tanggal: ikut filter bawaan dashboard")

    PROFILE_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    captured = {}

    with sync_playwright() as pw:
        ctx = pw.chromium.launch_persistent_context(
            str(PROFILE_DIR),
            channel="msedge",
            headless=False,
            no_viewport=True,
        )
        page = ctx.pages[0] if ctx.pages else ctx.new_page()

        def on_request(req):
            if req.method == "POST" and WIDGET_PATH in req.url and "request" not in captured:
                captured["request"] = req

        page.on("request", on_request)
        print(f"Membuka dashboard: {DASHBOARD_URL}")
        print("Kalau diminta login: klik tombol one-click TeamTalk di halaman SSO (TeamTalk PC harus aktif).")
        page.goto(DASHBOARD_URL, wait_until="domcontentloaded")

        deadline = time.time() + args.wait
        last_note = time.time()
        while "request" not in captured and time.time() < deadline:
            page.wait_for_timeout(1000)
            if time.time() - last_note > 30:
                left = int(deadline - time.time())
                print(f"  ...menunggu data Table Detail termuat (sisa {left} dtk). Kalau sudah login tapi belum muncul, buka/scroll ke tabel Table Detail.")
                last_note = time.time()

        if "request" not in captured:
            print("GAGAL: request data Table Detail tidak terdeteksi sampai batas waktu.")
            ctx.close()
            return 2

        req = captured["request"]
        headers = {k: v for k, v in req.all_headers().items() if k.lower() in KEEP_HEADERS}
        base_body = json.loads(req.post_data)
        print(f"Request dashboard tertangkap. Header yang dipakai ulang: {sorted(headers.keys())} (nilainya tidak dicetak)")

        try:
            print(f"Urutan paging: {args.order_by}")
            rows, total = collect(page, req.url, headers, base_body, args.page_size, start, end, args.order_by)
        except RuntimeError as exc:
            print(f"GAGAL: {exc}")
            ctx.close()
            return 3
        ctx.close()

    summarize(rows, total)

    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    out = OUT_DIR / f"table-detail-{stamp}.json"
    out.write_text(
        json.dumps(
            {
                "fetched_at": datetime.now().isoformat(timespec="seconds"),
                "page_size": args.page_size,
                "date_range": [start, end],
                "total_count": total,
                "request_body": base_body,
                "rows": rows,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"\nHasil mentah disimpan: {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
