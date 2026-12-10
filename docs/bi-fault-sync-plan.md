# Rencana Sinkron Data Gangguan dari BI ke Tracking Masalah

Status (10 Des 2026): tahap 1, 2, dan 3 selesai dan berjalan. Tahap 4 (tampilan) dikerjakan sendiri oleh pemilik app; kontrak data sudah tersedia di `publicApi.biFaults`.

Yang sudah ada di repo:
- `backend/tools/bi_probe.py`: prototipe baca saja.
- `backend/app/models/bi_fault.py`, `backend/alembic/versions/0059_bi_faults.py`: tabel `bi_faults` dan `bi_sync_runs`.
- `backend/app/services/bi_sync.py`: validasi, upsert, penandaan hilang, log run.
- `backend/app/services/bi_client.py`: pengambilan lewat HTTP dengan token tersimpan.
- `backend/tools/bi_collect.py`: collector (`--login`, `--no-browser`, refresh headless, `auth_required`, notifikasi TeamTalk).
- `backend/tools/bi_load_file.py`: memuat file hasil probe ke tabel.
- `backend/app/api/bi_faults.py`: `GET /api/public/bi-faults` dan `/status`.
- Tes: `test_bi_sync.py`, `test_bi_client.py`, `test_bi_faults_api.py` (38 tes).

Hasil uji lapangan:
- `--login` berhasil, lalu tiga kali `--no-browser` berhasil tanpa membuka browser.
- Run kedua dan seterusnya dengan data tidak berubah menghasilkan `baru=0 diperbarui=0 ditandai_hilang=0` (tidak ada duplikasi).
- Satu run setelah beberapa jam: 5 tiket berubah menjadi `Executed` dengan `exe_user` dan `solution_name` terisi, 3 tiket baru, 2 tiket ditandai hilang.
- Dari dua tiket yang ditandai hilang, satu terbukti `False Report` (disaring oleh dashboard). Satu lagi tidak ada sama sekali di BI pada jendela 7 hari, meskipun filter `False Report` dilepas.

Belum terukur: umur token HTTP dan keberhasilan refresh headless setelah token ditolak. Belum dijadwalkan di Task Scheduler.

## Tujuan

Data gangguan di dashboard BI (`bigdata.myoas.com`, report 189845, widget Table Detail 2552364) tampil otomatis di halaman tracking masalah. Data baru di BI muncul di web paling lambat 15 menit kemudian. Baris dari BI hanya bisa dibaca di web: perubahan dilakukan di sistem sumber, bukan di web.

## Ruang lingkup

Termasuk:
- Collector terjadwal yang membaca data BI lewat browser yang sudah login.
- Tabel baru `bi_faults` di Postgres yang sama dengan app.
- Endpoint baca dan status sinkron.
- Tampilan baris BI di halaman tracking masalah, read-only, dengan badge sumber.

Tidak termasuk:
- Edit baris BI dari web.
- Menulis balik ke BI atau sistem sumbernya.
- Catatan atau status tindak lanjut milik app di atas baris BI. Bisa ditambah nanti sebagai tabel `bi_fault_notes` (kunci `fault_code`) tanpa mengubah rancangan ini.

## Temuan

Sumber: JSON response dari endpoint BI dan `data-source/README-BIGDATA.md`.

- Endpoint data: `POST /datav-api/v3/widgets/getShareChartDisplayData/2552364`. Response ada di `payload.resultList`, skema di `payload.columns`, metadata `pageNo`, `pageSize`, `totalCount`.
- Hasil tahap 1 (10 Des 2026, `backend/tools/bi_probe.py`): 19 kolom sesuai harapan, tanpa kolom hilang atau baru. Rentang tanggal dapat diganti dari script (7 hari menghasilkan 132 baris). Volume sekitar 130 baris per 7 hari.
- `fault_code` terisi dan unik pada semua pengambilan yang lengkap (73, 36, dan 132 baris). Layak jadi kunci unik, tetap divalidasi di setiap putaran.
- Paging dengan urutan bawaan dashboard tidak stabil. Dashboard mengurutkan dengan `sum(fault_time)`, banyak baris bernilai sama, sehingga baris di perbatasan halaman muncul dobel atau terlewat (36 baris menghasilkan 33 unik, 132 menghasilkan 129 unik). Dengan `orders` diganti ke `fault_code` (unik), paging bersih (36 unik dari 36 dan 132 unik dari 132, ukuran halaman 10 dan 50).
- Status tiket berubah dari waktu ke waktu (`Tobe Accepted`, `Accepted`, `Executed`, `Verified`, `Withdrawn`). Satu tiket tercatat berpindah `Executed` ke `Verified` di antara dua pengambilan berselang beberapa menit. Karena itu sinkron harus meng-update baris lama.
- `fault_time` bisa negatif (4 dari 132 baris, minimum `-4.0`). `workshop` hanya `06车间`, `dm_area` hanya `DM3` dan `DM4`.
- Zona waktu: dua pengamatan independen menunjukkan jam di BI satu jam lebih maju dari WIB (UTC+8). Pertama, `fault_date` terbaru 09:25:13 saat jam PC 09:14. Kedua, tiket berjam 10:37:51 sudah ada di BI saat jam PC 10:01. Tidak mungkin tiket berasal dari masa depan jika BI memakai WIB. Disimpan apa adanya (tanpa zona waktu); belum dikonversi.
- Login memakai SSO one-click lewat TeamTalk PC. Tidak ada request tukar-tiket yang bisa ditiru dengan HTTP biasa. Cara yang terbukti jalan: browser dengan profil tersimpan, login pertama dengan `headless: false`, job berikutnya memakai profil yang sama.
- Request data dilakukan di dalam konteks browser yang sudah login (cookie dan token ikut otomatis). Token tidak dipindahkan ke kode.
- Filter tanggal, site, dan `sys_code` ada di body request. Collector menangkap request milik dashboard, mengubah rentang tanggal, lalu mengirim ulang di dalam halaman. Nama kolom tanggal tidak perlu diketahui.
- Masalah manual yang sudah ada tersimpan di `dm_meeting_summaries`. Strukturnya berbeda dari data BI, jadi data BI disimpan di tabel terpisah.
- README-BIGDATA.md menggambarkan proyek lain (Express, `src/connectors`, scheduler GEAM). Hanya pola dan temuannya yang dipakai, bukan skema lima tabel snapshot di dalamnya.

## Kolom `bi_faults`

Semua 19 kolom diambil.

| Kolom di DB | Field BI | Label di dashboard | Tipe |
|---|---|---|---|
| `fault_code` (unik) | `fault_code` | Trouble sheet number | teks |
| `is_failure_code` | `is_failure_code` | Generate fault code? | teks |
| `failure_name` | `failure_name` | Fault Category Name | teks |
| `fault_date` | `fault_date` | Fault start time | timestamp |
| `dt_status` | `TryO9LdLroC9LjTX` | DT Status | teks |
| `sys_code` | `sys_code` | Cable Number | teks |
| `dm_area` | `GNTYTD7nSlk0AXF0` | DM Area | teks |
| `rpt_user` | `rpt_user` | Leader Problem | teks |
| `device_code` | `device_code` | Asset Code | teks |
| `device_name` | `device_name` | Asset Name | teks |
| `fault_describe` | `fault_describe` | Description of fault phenomena | teks |
| `exe_user` | `exe_user` | Repairer | teks |
| `ques_name` | `ques_name` | Questions | teks |
| `reason_name` | `reason_name` | Cause | teks |
| `solution_name` | `solution_name` | Solution | teks |
| `pending_memo` | `pending_memo` | Failure Cause Analysis | teks |
| `workshop` | `workshop` | workshop | teks |
| `accept_time` | `sum(accept_time)` | Response Time | desimal |
| `fault_time` | `sum(fault_time)` | DT | desimal |

Kolom pengelola sinkron: `id`, `raw` (JSON baris mentah), `first_seen_at`, `last_seen_at`, `source_missing_at`.

Aturan:
- Nama field mentah dengan alias acak dan `sum(...)` hanya dipakai di collector. Pemetaan ke kolom DB eksplisit per nama field, bukan berdasarkan urutan kolom.
- Kode dan ID disimpan sebagai teks agar nol di depan tidak hilang.
- `fault_time` bisa negatif (contoh `-4.0`). Disimpan apa adanya dan tidak dibersihkan diam-diam.
- Nama dan nomor karyawan di `rpt_user` dan `exe_user` ikut tersimpan. Pastikan boleh ditampilkan di web.

## Arsitektur

```
[Task Scheduler, PC Windows dengan TeamTalk PC login]
    -> collector (Python + Playwright, profil browser tersimpan)
    -> baca Table Detail semua halaman
    -> validasi lengkap
    -> upsert ke Postgres (bi_faults) + catat bi_sync_runs

[Backend FastAPI] -> baca bi_faults -> [Frontend halaman masalah]
```

- Collector hanya menulis ke database. Backend tidak menjalankan browser.
- Collector harus jalan di PC Windows yang TeamTalk PC-nya aktif, dengan akun OS yang sama dengan profil browser dan sesi desktop yang login. Linux, headless, atau server tanpa desktop belum terverifikasi.
- Profil browser dan hasil mentah disimpan di folder yang diabaikan Git, di luar data bisnis.

## Tahap 1: prototipe collector mandiri

Tidak menyentuh kode app.

- Script `backend/tools/bi_probe.py` dengan Playwright (`launch_persistent_context`, `channel="msedge"`, `headless=False`).
- Login TeamTalk sekali secara manual, profil tersimpan.
- Membuka dashboard, menangkap request `getShareChartDisplayData`, mengubah rentang tanggal, mengirim ulang di dalam halaman, dan mengulang halaman sampai habis.
- Mencetak jumlah baris, jumlah halaman, daftar kolom, hasil cek keunikan `fault_code`, dan contoh data.
- Menyimpan hasil mentah ke folder yang diabaikan Git.

Selesai jika: semua halaman terambil, jumlah baris cocok dengan `totalCount`, dan keunikan `fault_code` terkonfirmasi (termasuk pada jendela lebih dari satu halaman).

Status: selesai. Opsi script: `--days N`, `--page-size N`, `--order-by <kolom|keep>` (default `fault_code`), `--wait <detik>`.

Aturan pengambilan yang dihasilkan tahap ini, wajib dipakai collector:
1. Ganti `orders` pada body request menjadi urut `fault_code` naik. Jangan memakai urutan bawaan dashboard.
2. Pakai ukuran halaman besar (500) agar umumnya satu halaman, tetap loop sampai `totalCount` terpenuhi.
3. Tolak seluruh hasil jika jumlah baris tidak sama dengan `totalCount`, ada `fault_code` kosong atau duplikat, atau ada halaman yang mengulang. Jangan menulis sebagian ke database.

## Tahap 2: sesi dan penjadwalan collector

- Pemeriksaan sesi valid: path akhir, respons data terautentikasi, dan komponen Table Detail ada. HTTP 200 saja tidak cukup karena halaman login juga bisa mengembalikan 200.
- Jika sesi habis: coba alur one-click TeamTalk terbatas. Jika perlu tindakan pengguna, tandai `auth_required`, hentikan job, pertahankan data terakhir, kirim notifikasi ke webhook TeamTalk.
- Lock per sumber supaya tidak ada dua job paralel dan tidak ada dua browser membuka profil yang sama.
- Timeout, retry terbatas dengan backoff, dan batas halaman/baris. Mencapai batas berarti gagal lengkap, bukan sukses parsial.
- Windows Task Scheduler tiap 15 menit, pada akun yang sedang login.

Selesai jika: collector berjalan beberapa jam sesuai jadwal tanpa campur tangan, dan perilaku saat sesi habis terdokumentasi.

## Tahap 3: backend

1. Migrasi Alembic `0059_bi_faults`: tabel `bi_faults` (kolom di atas) dan `bi_sync_runs`.
2. `bi_sync_runs`: waktu mulai dan selesai, status (`running`, `success`, `failed`, `auth_required`), jumlah baru, diperbarui, ditandai hilang, pesan error tersanitasi.
3. Servis `bi_sync` (dipakai collector): upsert per `fault_code`.
   - Baris baru dimasukkan, berubah diperbarui, tidak berubah hanya memperbarui `last_seen_at`.
   - Penandaan `source_missing_at` hanya setelah semua halaman terambil lengkap, dan hanya untuk baris di dalam jendela tanggal yang sama. Baris di luar jendela tidak disentuh.
   - Baris yang muncul lagi mengosongkan `source_missing_at`.
   - Hasil kosong atau gagal sebagian tidak menandai apa pun.
   - Kunci duplikat yang tidak terjelaskan menghentikan penulisan, tidak dijumlahkan diam-diam.
4. Endpoint:
   - Daftar `bi_faults` dengan filter tanggal, workshop, DM area, dan status hilang.
   - Status sinkron (`last_synced_at` yang berhasil, waktu upaya terakhir, hasil, error terakhir, penanda stale).
5. Pemetaan `dm_area` ke `dm_groups` dan `workshop` ke workshop app, jika padanannya ada. Jika tidak ada, tampilkan nilai BI apa adanya.

Selesai jika: sinkron berjalan sendiri, tidak menggandakan data, dan penandaan hilang hanya terjadi di dalam jendela yang lengkap.

## Tahap 4: frontend

- Halaman `masalah/` menggabungkan baris manual dan baris BI, dengan badge sumber "BI".
- Baris BI tanpa aksi edit.
- Penanda "terakhir sinkron X menit lalu". Peringatan jika sinkron gagal atau tidak berhasil lebih dari 1 jam.
- Baris dengan `source_missing_at` terisi diberi penanda terpisah, tidak disembunyikan.
- Teks lewat berkas `locales` (id, en, zh). JSX diedit surgikal tanpa formatter, tanpa komentar.
- Ekspor Excel di halaman ini menyertakan baris BI.

## Pengujian

- Unit: upsert (baru, berubah, tidak berubah), penandaan hilang di dalam dan di luar jendela, hasil kosong, kunci duplikat, nilai `fault_time` negatif.
- Integrasi: dua putaran sinkron berturut-turut tidak menggandakan data.
- Manual: tambah atau ubah data di BI, tunggu satu siklus, cek di web. Uji juga sesi habis.
- `corepack pnpm@10.34.3 exec tsc --noEmit` dan `corepack pnpm@10.34.3 run build` sebelum commit.

## Keputusan dan hal yang belum diketahui

1. Bahasa collector: default Python + Playwright (satu stack dengan backend). Alternatif Node + `puppeteer-core`.
2. PC Windows untuk collector: laptop atau PC kantor yang selalu menyala. Menentukan seberapa realistis jadwal 15 menit.
3. Zona waktu `fault_date`: bukti sementara menunjukkan UTC+8 (BI satu jam lebih maju dari WIB). Konfirmasi dengan satu tiket yang jam aslinya diketahui, lalu tentukan apakah disimpan sebagai UTC+8 atau dikonversi ke WIB.
4. Satuan `fault_time` dan `accept_time` (menit?) dan arti nilai negatif.
5. Pemetaan `workshop` ("06车间") dan `dm_area` (`DM3`, `DM4`) ke data app.
6. Tiket berstatus `Withdrawn`: ditampilkan, ditandai, atau disaring.
7. Boleh tidaknya nama dan nomor karyawan di `rpt_user` dan `exe_user` ditampilkan di web.

## Risiko

| Risiko | Penanganan |
|---|---|
| Sesi TeamTalk atau BI habis | Status `auth_required`, notifikasi TeamTalk, data terakhir tetap tampil |
| PC collector mati atau logout | Peringatan stale di web, tampilkan waktu sinkron berhasil terakhir |
| Paging BI menghasilkan baris dobel atau terlewat | Urutan `fault_code`, ukuran halaman besar, tolak hasil jika baris tidak sama dengan `totalCount` atau ada kunci duplikat |
| Format response atau field BI berubah | Simpan `raw`, validasi kolom wajib, hentikan penulisan jika skema tidak cocok |
| Dipakai dengan akun pribadi | Cek kebijakan IT, interval tidak lebih rapat dari 15 menit, API resmi lebih baik jika tersedia |
| Token, cookie, atau profil browser bocor | Simpan di folder yang diabaikan Git, batasi hak akses, sanitasi log, jangan simpan token di `raw` |
| Dashboard diubah (ID widget atau field) | Verifikasi widget berdasarkan nama, skema, dan ID setiap putaran |

## Urutan kerja

1. Tahap 1 sebagai prototipe, tanpa menyentuh app.
2. Tahap 2 setelah tahap 1 membuktikan data lengkap bisa ditarik.
3. Tahap 3 dan 4 setelah tahap 1 dan 2 terbukti.
