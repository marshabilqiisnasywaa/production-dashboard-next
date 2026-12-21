# Sinkron Tiket BI ke Tracking Abnormal

Data tiket kerusakan dari dashboard BI (`bigdata.myoas.com`, widget Table Detail) diambil otomatis tiap 15 menit ke tabel `bi_faults`, lalu tampil di tab **Masalah BI** pada halaman Tracking Abnormal. Data tidak pernah ditulis balik ke BI. Admin bisa mengoreksi sebagian field di web, dan koreksi itu disimpan terpisah sehingga tidak tertimpa sync. Jam ditampilkan apa adanya dari BI.

Rencana dan keputusan desain ada di [docs/bi-fault-sync-plan.md](docs/bi-fault-sync-plan.md). Untuk membuat sync serupa di proyek lain, baca [docs/panduan-sinkron-bi.md](docs/panduan-sinkron-bi.md).

## Cara kerja singkat

1. Windows Task Scheduler menjalankan `backend/tools/bi_collect.py` tiap 15 menit.
2. Skrip mengambil data BI lewat HTTP memakai sesi yang tersimpan. Browser tidak dibuka.
3. Kalau sesi ditolak, skrip memperbarui sesi lewat token SSO (dari tombol Login SSO), lalu lewat Edge tersembunyi. Kalau semuanya gagal, status menjadi `auth_required` dan satu pesan TeamTalk dikirim.
4. Data disimpan per `fault_code`. Tiket yang hilang dari BI ditandai, tidak dihapus.
5. Backend menyajikan data di `/api/public/bi-faults` dan status di `/api/public/bi-faults/status`.

Sesi login disimpan di `backend/.local/bigdata/` (tidak ikut git). Log ada di `backend/.local/bigdata/collect.log`.

## Pasang di PC server (sekali saja)

Jalankan dari folder `backend`.

```powershell
git pull
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\alembic upgrade head
```

Restart backend, lalu `pnpm run build` dan restart frontend.

Login BI satu kali. Edge terbuka, klik login TeamTalk, jendela menutup sendiri:

```powershell
.\.venv\Scripts\python.exe tools\bi_collect.py --login
```

Tes tanpa browser:

```powershell
.\.venv\Scripts\python.exe tools\bi_collect.py --no-browser
```

Daftarkan jadwal 15 menit:

```powershell
powershell -ExecutionPolicy Bypass -File tools\register_bi_task.ps1
```

Syarat PC server:

- Task berjalan sebagai user Windows yang sedang login, jadi user itu harus login (atau auto-logon) setelah PC restart.
- TeamTalk ikut menyala dan login dengan akun yang sama.

## Login SSO dari panel admin

Login BI tidak perlu terminal lagi. Dari PC server, buka Admin > Tracking Problem > Machine issues, lalu klik **Login SSO**.

1. Browser default di PC server membuka halaman login SSO (`sso.myoas.com`). Kalau browser itu sudah login SSO OPPO, langkah ini selesai sendiri dalam beberapa detik. Kalau belum, login sekali di tab itu (batas 5 menit).
2. Server menyimpan token SSO (berlaku 30 hari, access token diperbarui sendiri tiap 12 jam), membuka BI di Edge tersembunyi, lalu langsung sinkron.
3. Panel menampilkan "SSO BI terhubung, berlaku N hari lagi". Tiga hari sebelum habis, TeamTalk mengirim pengingat.

Tombol harus diklik dari PC server, karena SSO mengembalikan login ke `localhost` di PC yang membuka browser. Akun SSO yang login dipakai untuk menarik data BI. Token disimpan di `backend/.local/bigdata/sso_tokens.json` dan tidak pernah dikirim ke browser atau ditulis ke log. Status login ada di `sso_login.json`, error proses login di `sso_login.err`, keduanya di folder yang sama.

Login SSO memakai client `openclaw-desktop` dari skill OPPO `agent-sso-login`.

Dari terminal (cadangan): `.\.venv\Scripts\python.exe tools\bi_collect.py --sso-login`

## Menjalankan

| Mau apa                                    | Perintah (dari folder `backend`)                                        |
| ------------------------------------------ | ----------------------------------------------------------------------- |
| Jalankan sync sekarang, tanpa browser      | `.\.venv\Scripts\python.exe tools\bi_collect.py --no-browser`           |
| Jalankan sync sekarang, boleh refresh sesi | `.\.venv\Scripts\python.exe tools\bi_collect.py`                        |
| Login ulang BI                             | `.\.venv\Scripts\python.exe tools\bi_collect.py --login`                |
| Ambil 30 hari ke belakang                  | `.\.venv\Scripts\python.exe tools\bi_collect.py --no-browser --days 30` |
| Jalankan task sekarang lewat scheduler     | `Start-ScheduledTask -TaskName "BI Fault Sync"`                         |

Bawaan mengambil 30 hari terakhir sampai besok.

## Mematikan

Matikan sementara, bisa dinyalakan lagi:

```powershell
Disable-ScheduledTask -TaskName "BI Fault Sync"
```

Nyalakan lagi:

```powershell
Enable-ScheduledTask -TaskName "BI Fault Sync"
```

Hapus permanen:

```powershell
powershell -ExecutionPolicy Bypass -File tools\register_bi_task.ps1 -Remove
```

Menghentikan run yang sedang berjalan:

```powershell
Stop-ScheduledTask -TaskName "BI Fault Sync"
```

Data yang sudah masuk ke database tetap ada setelah task dimatikan. Halaman Masalah BI tetap menampilkannya, dan teks "Sinkron terakhir" berubah merah setelah 60 menit tanpa sync berhasil.

## Mengecek apakah masih jalan

Status dari backend:

```powershell
curl http://localhost:8000/api/public/bi-faults/status
```

`lastStatus: "success"` dan `stale: false` berarti sehat. `stale: true` berarti lebih dari 60 menit tanpa sync berhasil. Kalau `lastStatus` berisi `auth_required` atau `failed`, alasannya ada di `lastError`.

Log kolektor:

```powershell
Get-Content backend\.local\bigdata\collect.log -Tail 15
```

Baris sehat: `OK run_id=... diambil=... baru=...`. Tanda masalah: `Sesi ditolak`, `auth_required`, `ERROR`.

Task Scheduler:

```powershell
Get-ScheduledTaskInfo -TaskName "BI Fault Sync" | Format-List LastRunTime,LastTaskResult,NextRunTime,NumberOfMissedRuns
```

`LastTaskResult` 0 berarti OK. 4 berarti masalah akun atau sesi, 5 berarti error tak terduga.

## Kalau ada masalah

| Gejala                                                          | Penyebab                                                                                   | Perbaikan                                                                                     |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| Pesan TeamTalk "Sinkron BI ditolak" atau status `auth_required` | Sesi BI kedaluwarsa dan refresh otomatis gagal                                             | Dari PC server, klik **Login SSO** di Admin > Tracking Problem > Machine issues. Cara lama: `tools\bi_collect.py --login` |
| Pesan "Sinkron BI berhenti" soal akun                           | Akun TeamTalk di PC server berganti, kolektor berhenti sengaja supaya data tidak tercampur | Login ulang dengan akun yang benar. Kalau ganti akun disengaja: `--login --allow-user-change` |
| `stale: true` tapi tidak ada pesan                              | Task mati, PC mati, atau tidak ada user yang login                                         | Cek `Get-ScheduledTaskInfo`, login ke PC, pastikan task `Ready`                               |
| Sync ditolak karena terlalu banyak tiket hilang sekaligus       | Pengaman: lebih dari 30% (minimal 10) tiket ditandai hilang dalam satu run                 | Cek dulu data BI. Kalau memang benar, jalankan sekali dengan `--accept-missing`               |
| Dua kolektor di dua PC                                          | Akun TeamTalk yang sama dipakai bersamaan, sesi bisa saling jatuh                          | Nonaktifkan task di salah satu PC                                                             |

## Isi yang ditambahkan fitur ini

- Backend: `app/models/bi_fault.py`, `app/services/bi_client.py`, `app/services/bi_sync.py`, `app/api/bi_faults.py`, migrasi `alembic/versions/0059_bi_faults.py`
- Kolektor: `backend/tools/bi_collect.py`, `backend/tools/register_bi_task.ps1`
- Frontend: `frontend/src/features/dm-dashboard/masalah/` (`biRows.ts`, `useBiFaults.ts`, `MasalahBiToolbar.tsx`, tab di `MasalahPage.tsx`)
- Tes: `backend/tests/test_bi_sync.py`, `test_bi_client.py`, `test_bi_faults_api.py`, `test_bi_sso.py`
- Login SSO: `app/services/bi_sso.py`, `app/api/bi_sso.py`, mode `--sso-login` di `bi_collect.py`, panel `frontend/src/features/dm-dashboard/admin/BiSsoBar.tsx`
