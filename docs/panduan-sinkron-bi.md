# Panduan sinkron data dari dashboard BI

Panduan ini untuk menarik data tabel dari dashboard BI (`bigdata.myoas.com`, halaman share DataV) ke database sendiri secara otomatis, di proyek mana pun. Contoh yang sudah jalan ada di repo ini: tiket kerusakan di Tracking Abnormal. Perintah operasional sehari-hari untuk contoh itu ada di [README-BI-SYNC.md](../README-BI-SYNC.md).

## 1. Kapan cara ini dipakai

Pakai cara ini kalau:

- datanya hanya tersedia di dashboard BI, tanpa akses database dan tanpa API resmi
- login-nya SSO TeamTalk, tanpa username dan password yang bisa ditaruh di skrip
- data boleh terlambat sekitar 15 menit

Cara ini bergantung pada request internal dashboard. Kalau tim BI mengubah dashboard, sync bisa berhenti. Kalau ada API resmi atau akses database, pakai itu.

## 2. Cara kerja

```
Task Scheduler (tiap 15 menit)
   └─ collector
        ├─ ada sesi tersimpan → panggil endpoint BI lewat HTTP (tanpa browser)
        ├─ sesi ditolak       → Edge tersembunyi memperbarui sesi → ulangi
        ├─ refresh gagal      → status auth_required + satu notifikasi
        └─ data diterima      → validasi → upsert ke database → catat run
                                                │
                           backend API ← database → web
```

Browser hanya dipakai untuk **mendapatkan sesi**. Pengambilan data sehari-hari lewat HTTP biasa.

Sesi terdiri dari: URL endpoint, header `Authorization: Bearer ...`, cookie, dan body request. Semuanya disalin dari satu request asli yang dikirim dashboard.

## 3. Mencari endpoint widget baru

1. Buka link share dashboard di Edge, login TeamTalk.
2. Tekan F12, tab **Network**, isi filter `getShareChartDisplayData`.
3. Gulir sampai tabel yang mau diambil **terlihat di layar**. Widget baru meminta datanya saat terlihat.
4. Klik request milik tabel itu, lalu catat:
   - **Headers:** URL-nya. Bentuknya `POST /datav-api/v3/widgets/getShareChartDisplayData/<WIDGET_ID>`
   - **Payload:** body request (halaman, urutan, filter)
   - **Response:** `payload.resultList`, `payload.totalCount`, `payload.pageNo`, `payload.pageSize`
5. Dari satu baris di `resultList`, catat semua nama field. Sebagian nama berupa kode acak (contoh `TryO9LdLroC9LjTX` untuk status), jadi cocokkan nilainya dengan kolom yang tampil di layar.
6. Tentukan satu field yang **unik per baris** (di contoh: `fault_code`). Tanpa kunci unik, upsert dan paging tidak bisa diandalkan.

Jangan memakai "Copy as cURL" lalu menempelkannya di chat, tiket, atau dokumen. Isinya token login yang masih aktif.

## 4. File yang disalin dan yang diubah

| File di repo ini | Peran | Yang perlu diubah di proyek baru |
| --- | --- | --- |
| `backend/app/services/bi_client.py` | ambil data lewat HTTP, paging, cek akun | `DASHBOARD_URL`, `WIDGET_PATH`, kunci unik `fault_code` di `build_body` dan `fetch_all` |
| `backend/tools/bi_collect.py` | login, refresh sesi, lock, log, notifikasi | import model dan fungsi sync, nama folder `ROOT`, `--days`, teks notifikasi |
| `backend/app/services/bi_sync.py` | pemetaan field, validasi, upsert, tandai hilang | `FIELD_MAP`, `NUMBER_COLUMNS`, parsing tanggal, model |
| `backend/app/models/bi_fault.py` | tabel data dan riwayat run | kolom sesuai data baru |
| `backend/alembic/versions/0059_bi_faults.py` | migrasi | buat migrasi sendiri |
| `backend/app/api/bi_faults.py` | API baca dan status | field dan filter |
| `backend/tools/register_bi_task.ps1` | daftar Task Scheduler | nama task dan nama skrip |
| `backend/tools/bi_probe.py` | uji coba tarik data ke file JSON | sama seperti `bi_client.py` |

Dependensi: `playwright` (memakai Edge bawaan Windows, `channel="msedge"`, tidak perlu unduh browser) dan `httpx`.

Kalau satu PC menjalankan lebih dari satu sync, beri tiap collector folder `ROOT` sendiri. Dua proses tidak bisa memakai satu profil Edge bersamaan.

## 5. Jebakan yang sudah pernah terjadi

Semua ini ditemukan saat membuat contoh di repo ini.

| Gejala | Penyebab | Solusi yang dipakai |
| --- | --- | --- |
| Baris dobel dan ada baris hilang antar halaman | Urutan bawaan BI memakai kolom yang nilainya banyak sama | Paksa urutan memakai kunci unik, halaman besar (500), tolak hasil kalau jumlah baris tidak sama dengan `totalCount` atau ada kunci dobel |
| Request data tidak pernah muncul, jendela menunggu terus | Widget tabel baru dimuat saat terlihat, jendela terlalu kecil | Headless memakai viewport tinggi (1920x2400). Jendela terlihat diperbesar setelah dashboard termuat |
| Di PC tertentu isi (body) request tidak terbaca, padahal di PC lain bisa | Playwright tidak mendapat body dari Edge di PC itu. Penyebab pastinya belum diketahui | Body dibaca dari dalam halaman (hook pada `XMLHttpRequest` dan `fetch`). Cadangan: body dari sesi sebelumnya |
| Jam tampak beda satu jam | BI mengirim waktu UTC+8 tanpa zona | Putuskan di awal: tampilkan apa adanya (dipakai di sini) atau konversi. Catat keputusannya |
| Isi field tidak sesuai namanya | `solution_name` berisi penyebab, `pending_memo` berisi tindakan | Cocokkan dengan beberapa baris asli, jangan menebak dari nama |
| Angka durasi negatif | Memang dari sumbernya | Simpan apa adanya, tangani saat menghitung |
| Status lama tidak pernah berubah | Collector hanya mengambil N hari terakhir | Pilih jendela lebih panjang dari waktu terlama sebuah baris masih berubah (di sini 30 hari) |
| Baris hilang dari BI | Dihapus, atau disaring dashboard (misalnya laporan palsu) | Jangan hapus. Tandai `source_missing_at`, pulihkan kalau muncul lagi |

## 6. Aturan sync yang disarankan dipertahankan

- **Upsert berdasarkan kunci unik.** Menarik data yang sama berkali-kali tidak menambah baris.
- **Semua atau tidak sama sekali.** Kalau satu validasi gagal, tidak ada baris yang disimpan dan run dicatat `failed`.
- **Tandai hilang hanya di dalam jendela tanggal** yang diambil, dan tidak pernah dari hasil kosong.
- **Pengaman hilang massal:** run ditolak kalau yang hilang lebih dari 10 baris dan lebih dari 30% baris aktif di jendela itu. Lewati satu kali dengan `--accept-missing` setelah dicek.
- **Cek identitas:** sesi baru dari akun BI lain ditolak (dibaca dari cookie `lastUserId`), kecuali diberi `--allow-user-change`.
- **Lock file** supaya dua run tidak bertumpuk. Lock yang lebih tua dari 20 menit dianggap basi.
- **Riwayat run** disimpan di database, supaya web bisa menampilkan "sinkron terakhir" dan memberi peringatan (di sini: lebih dari 60 menit).

## 7. Kalau data BI perlu diedit di web

Jangan menulis edit ke tabel hasil sync, karena sync berikutnya menimpanya.

Pakai tabel terpisah yang mengacu ke kunci unik (di sini `bi_fault_edits`): simpan nilai edit, daftar field yang diedit, dan nilai BI saat diedit. API menggabungkan keduanya saat dibaca. Dengan begitu edit bertahan, field yang tidak diedit tetap mengikuti BI, dan perubahan di BI setelah diedit bisa ditandai. Rancangannya ada di [bi-fault-edit-plan.md](bi-fault-edit-plan.md).

## 8. Memasang di PC yang menjalankan sync

Syarat: Windows yang selalu menyala, Edge, TeamTalk terpasang, akses ke jaringan BI dan ke database.

Dari folder `backend`:

```powershell
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\alembic upgrade head
.\.venv\Scripts\python.exe tools\bi_collect.py --login
.\.venv\Scripts\python.exe tools\bi_collect.py --refresh
powershell -ExecutionPolicy Bypass -File tools\register_bi_task.ps1
```

| Perintah | Fungsi | Diulang otomatis |
| --- | --- | --- |
| `--login` | membuka Edge untuk login, menyimpan sesi | tidak |
| `--refresh` | menguji pembaruan sesi tanpa jendela | tidak |
| `--no-browser` | cek apakah sesi tersimpan masih diterima | tidak |
| `register_bi_task.ps1` | mendaftarkan jadwal tiap 15 menit | ya, yang berulang hanya ini |

Yang perlu disiapkan di PC itu:

- User Windows harus tetap login. Layar terkunci boleh, *sign out* tidak. Setelah restart perlu login lagi, atau auto-logon (minta izin IT).
- Sleep dimatikan.
- Notifikasi TeamTalk **mati secara bawaan**. Isi `TEAMTALK_ENABLED=true` dan `TEAMTALK_WEBHOOK_URL` di `.env`.
- Berapa lama sesi SSO bertahan belum diketahui. Sewaktu-waktu `--login` bisa perlu diulang.

## 9. Memeriksa dan memperbaiki

Log ada di `backend/.local/bigdata/collect.log`.

| Di log atau scheduler | Arti | Tindakan |
| --- | --- | --- |
| `OK run_id=... diambil=...` | sehat | tidak ada |
| `auth_required` (kode keluar 4) | sesi mati dan refresh gagal, atau akun berganti | `--login` |
| `DITOLAK: ...` (kode keluar 1) | data tidak lolos validasi | baca alasannya, cek BI |
| `gagal: ...` (kode keluar 3) | BI tidak bisa dihubungi atau membalas error | cek jaringan, tunggu run berikutnya |
| `ERROR tak terduga` (kode keluar 5) | masalah lain, misalnya migrasi belum dijalankan | baca pesan error |

## 10. Keamanan

- `backend/.local/` harus ada di `.gitignore`. Di dalamnya token login, profil browser, dan data mentah.
- Sesi memakai **akun pribadi** orang yang login. Semua pengambilan data tercatat atas namanya. Minta izin pemilik data, dan kalau bisa pakai akun layanan.
- Jangan memakai nama atau nomor karyawan asli di data tes. Contoh di repo ini masih memakainya, jangan ditiru.
- Perhatikan apakah repo publik sebelum menaruh alamat internal di kode atau dokumen.
- API yang dibuat dari data ini ikut membuka isinya. Di contoh ini endpoint baca bersifat publik dan memuat nama karyawan. Di proyek baru, putuskan sejak awal apakah perlu login.

## Checklist proyek baru

- [ ] Izin pemilik data dan akun yang dipakai sudah jelas
- [ ] Widget ID, body, daftar field, dan kunci unik sudah dicatat
- [ ] Uji paging dengan halaman kecil, hasilnya tanpa dobel dan sama dengan `totalCount`
- [ ] `FIELD_MAP`, model, dan migrasi dibuat
- [ ] Jendela hari dan zona waktu diputuskan
- [ ] `--login`, `--refresh`, dan `--no-browser` berhasil **di PC yang akan dipakai**
- [ ] Task terdaftar, dicek lagi setelah 30 menit dan setelah PC restart
- [ ] Notifikasi diuji
- [ ] `.local/` tidak ikut git
