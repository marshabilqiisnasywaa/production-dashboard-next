import argparse
import json
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.db.session import SessionLocal
from app.services.bi_sync import BiSyncError, sync_rows, window_from_body


def main() -> int:
    parser = argparse.ArgumentParser(description="Muat file hasil bi_probe.py ke tabel bi_faults.")
    parser.add_argument("file", help="Path file JSON dari backend/.local/bigdata/probe/")
    args = parser.parse_args()

    data = json.loads(Path(args.file).read_text(encoding="utf-8"))
    rows = data["rows"]
    forced = data.get("date_range") or [None, None]
    if forced[0] and forced[1]:
        start, end = date.fromisoformat(forced[0]), date.fromisoformat(forced[1])
    else:
        start, end = window_from_body(data.get("request_body") or {})
    print(f"File: {args.file}")
    print(f"Baris: {len(rows)}  totalCount: {data.get('total_count')}  jendela: {start} s/d {end}")

    with SessionLocal() as db:
        try:
            result = sync_rows(db, rows, data.get("total_count"), start, end)
        except BiSyncError as exc:
            print(f"DITOLAK: {exc}")
            return 1

    print(
        f"Selesai. run_id={result.run_id} baru={result.inserted} diperbarui={result.updated} "
        f"dipulihkan={result.restored} ditandai_hilang={result.marked_missing}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())