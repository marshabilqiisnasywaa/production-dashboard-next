# Rencana: edit lokal untuk tiket BI

Status: sudah dikerjakan (backend dan frontend). Pemilih kategori memakai `CategoryPathSelect` dan `useCategoryOptions` yang sudah ada di `frontend/src/features/dm-dashboard/categoryPath.tsx`, jadi `AbnormalCategoryPicker.tsx` tidak dibuat. Tampilan dialog edit di panel admin belum dicek di browser.

## Tujuan

Tiket yang sudah ditarik dari BI ke tabel `bi_faults` bisa dikoreksi dan dilengkapi di web, tanpa mengubah BI. Yang boleh diedit:

| Field | Kolom BI | Catatan |
| --- | --- | --- |
| Area DM | `dm_area` | teks bebas atau pilihan dari area yang sudah ada |
| Deskripsi masalah | `fault_describe` | tampil sebagai judul masalah |
| Nama pertanyaan | `ques_name` | tampil sebagai detail masalah |
| Penyebab | `solution_name` | di BI isinya penyebab, bukan solusi |
| Solusi | `pending_memo` | di BI isinya tindakan yang dilakukan |
| Kategori | (baru) | diisi sendiri memakai Code 1 › 2 › 3 dari sistem, sama seperti masalah DM meeting |

Field lain (tanggal, line, input by, PIC, status, aset, waktu) tetap murni dari BI dan tidak bisa diedit.

## Masalah utama: sync menimpa kolom

`apply_rows` di `backend/app/services/bi_sync.py` menulis ulang semua kolom data tiap kali BI berubah. Kalau edit disimpan langsung di `bi_faults`, edit hilang pada sync berikutnya. Karena itu edit disimpan di tabel terpisah dan digabung saat dibaca. Kode sync tidak diubah.

## Desain data

Tabel baru `bi_fault_edits`, satu baris per tiket (migrasi `0060`):

| Kolom | Isi |
| --- | --- |
| `fault_code` | unik, mengacu ke `bi_faults.fault_code` (bukan FK ke id, supaya tetap valid kalau baris BI dibuat ulang) |
| `dm_area`, `fault_describe`, `ques_name`, `solution_name`, `pending_memo` | nilai edit, boleh kosong |
| `edited_fields` | JSON daftar field yang sedang diedit. Dibutuhkan supaya "dikosongkan sengaja" berbeda dari "belum diedit" |
| `baseline` | JSON nilai BI saat field itu diedit. Dipakai untuk mendeteksi BI berubah setelah diedit |
| `category_codes` | JSON, sampai 3 kode, sama bentuknya dengan `category_codes` masalah meeting |
| `edited_by`, `edited_at` | siapa dan kapan terakhir mengubah |

Nilai efektif = edit kalau field ada di `edited_fields`, kalau tidak nilai dari BI.

## Aturan saat BI berubah setelah diedit

Edit lokal selalu menang. Kalau nilai BI sekarang berbeda dari `baseline`, field itu diberi tanda "BI berubah sejak diedit" beserta nilai BI terbarunya, dan pengguna memilih **Pakai nilai BI** (menghapus edit field itu) atau **Tetap pakai edit saya** (memperbarui baseline). Tidak ada yang tertimpa diam-diam.

Tiket yang hilang dari BI (`source_missing`) tetap bisa diedit dan edit tidak hilang.

## Kategori

- Disimpan sebagai `category_codes` (Code 1, lalu 2, lalu 3).
- Validasi memakai `resolve_category_path` di `backend/app/services/abnormal_categories.py`, yang sudah memeriksa kode aktif, hierarki induk, dan cabang "other". Tidak ada aturan baru.
- Kode 1 wajib kalau kategori diisi. Code 2 dan 3 mengikuti aturan yang sama dengan form meeting.
- Daftar pilihan dari `GET /api/abnormal-categories/options`.
- Tampilan: kalau `category_codes` terisi, tampil dengan `CategoryCodeBadges` seperti di tabel DM meeting. Kalau belum, tetap tampil chip BI (`reason_name`, `failure_name`) sebagai cadangan, diberi label "dari BI".
- Chip kategori BI tidak dipetakan otomatis ke Code 1–3. Pemetaannya manual lewat edit.

Pemilih 3 tingkat memakai komponen yang sama dengan form ringkasan meeting (`CategoryPathSelect`).

## API

Semua di `backend/app/api/bi_faults.py`, router baru untuk endpoint yang butuh login.

| Method | Path | Fungsi |
| --- | --- | --- |
| `PATCH` | `/api/bi-faults/{fault_code}` | simpan edit. Body hanya berisi field yang diubah. Nilai `null` pada field berarti "kembalikan ke BI" |
| `DELETE` | `/api/bi-faults/{fault_code}/edits` | hapus semua edit satu tiket |

Pembacaan `GET /api/public/bi-faults` tetap publik. Responsnya ditambah per tiket:

- nilai efektif di field yang sama seperti sekarang (frontend tidak perlu diubah banyak)
- `categoryCodes`
- `edited`: daftar field yang diedit
- `bi`: nilai asli BI untuk field yang diedit
- `biChanged`: daftar field yang nilai BI-nya berubah sejak diedit
- `editedBy`, `editedAt`

Validasi: panjang teks dibatasi (mis. 2000 karakter), teks dipangkas dari spasi tepi, dan edit yang sama persis dengan nilai BI dianggap bukan edit.

## Keputusan

- Hanya admin dan superadmin yang boleh edit (`get_current_admin`). Leader tidak.
- Tidak ada riwayat perubahan. Yang disimpan hanya edit terakhir beserta siapa dan kapan.
- Edit lokal menang kalau BI berubah, dengan tanda peringatan.
- Area DM berupa teks bebas (maksimal 32 karakter, sama dengan kolom BI).
- Pembacaan tetap publik, jadi hasil edit juga terlihat di halaman publik.

## Frontend

- Panel admin, `admin/BiProblems.tsx`: kolom aksi dengan tombol Edit. Klik membuka dialog berisi lima field teks dan pemilih Code 1–3. Tiap field menampilkan nilai BI asli di bawahnya dan tombol "Kembalikan ke BI".
- Baris yang diedit diberi chip "Diedit". Baris dengan `biChanged` diberi tanda peringatan dan pilihan di dialog.
- Halaman publik, tab Masalah BI: hanya menampilkan nilai efektif, chip "Diedit", dan kategori Code 1–3. Tidak ada tombol edit.
- Filter kategori di toolbar BI menambah opsi Code 1 dari `category_codes`.
- `api.ts`: tipe `DmBiFault` ditambah field baru, dan `biFaultApi.update/reset` dengan token login.
- `biRows.ts`: `toBiRow` membaca `categoryCodes` dan `edited`, `matchesBiTable` ikut mencari di kategori.
- Teks baru ditambahkan ke `locales/en/ui.json`.

## Tes

- Backend: edit bertahan setelah sync menimpa nilai BI. Field dikosongkan sengaja tetap kosong. BI berubah memunculkan `biChanged`. Reset mengembalikan nilai BI. Kategori tidak valid ditolak. Tanpa login ditolak. Tiket `source_missing` tetap bisa diedit.
- Frontend: tes `biRows.test.ts` untuk gabungan kategori dan tanda diedit.
- Visual: dialog edit di panel admin dan tab publik.

## Tahapan

1. Migrasi `0060` dan model `BiFaultEdit`, lalu tes bahwa sync tidak menyentuh edit.
2. Layanan penggabungan nilai efektif dan perluasan `GET`.
3. `PATCH` dan `DELETE` dengan validasi kategori.
4. Frontend publik: tampil nilai efektif, chip, kategori.
5. Frontend admin: dialog edit, reset, penanganan `biChanged`.
6. Tes, build, dan cek visual.

## Daftar perubahan per file

### Backend, file baru

| File | Isi |
| --- | --- |
| `backend/alembic/versions/0060_bi_fault_edits.py` | membuat tabel `bi_fault_edits` dan indeks unik `fault_code`. `down_revision` = `0059` |
| `backend/app/services/bi_fault_edits.py` | `effective_values(row, edit)`: menggabungkan nilai BI dan edit. `bi_changed(row, edit)`: field yang nilai BI-nya berbeda dari `baseline`. `apply_edit(db, row, payload, admin_name)`: menyimpan edit, mengisi `baseline`, membuang field yang nilainya sama dengan BI, menghapus baris edit kalau tidak ada yang tersisa. `reset_edits(db, fault_code)` |
| `backend/app/api/bi_fault_edits.py` | router `prefix="/bi-faults"` dengan `PATCH /{fault_code}` dan `DELETE /{fault_code}/edits`. Keduanya `Depends(get_current_admin)`. Router terpisah karena router lama berprefix `/public/bi-faults` dan `main.py` hanya memuat satu `router` per modul |
| `backend/tests/test_bi_fault_edits.py` | tes layanan dan API (daftar di bagian Tes) |

### Backend, file yang diubah

| File | Perubahan |
| --- | --- |
| `backend/app/models/bi_fault.py` | tambah kelas `BiFaultEdit` |
| `backend/app/models/__init__.py` | daftarkan `BiFaultEdit` |
| `backend/app/schemas.py` atau schema di `bi_fault_edits.py` | `BiFaultEditIn` (lima field teks opsional, `category_codes` opsional maksimal 3, mengikuti `MeetingSummaryIn`) |
| `backend/app/api/bi_faults.py` | `BiFaultOut` ditambah `category_codes`, `edited`, `bi`, `bi_changed`, `edited_by`, `edited_at`. `list_bi_faults` memuat edit per `fault_code` dalam satu query (`IN`), menggabungkan nilai efektif, dan filter `dm_area` memakai nilai efektif (filter dilakukan di Python setelah `MAX_ROWS` baris dimuat) |
| `backend/app/main.py` | impor `bi_fault_edits` dan tambahkan ke tuple di loop `for module in (...)` |

Tidak disentuh: `bi_sync.py`, `bi_client.py`, `tools/bi_collect.py`.

### Frontend, file baru

| File | Isi |
| --- | --- |
| `frontend/src/features/dm-dashboard/admin/BiFaultEditDialog.tsx` | dialog edit: lima field, pemilih Code 1–3, nilai BI asli di bawah tiap field, tombol "Kembalikan ke BI" per field, panel "BI berubah sejak diedit" dengan dua pilihan |

### Frontend, file yang diubah

| File | Perubahan |
| --- | --- |
| `frontend/src/features/dm-dashboard/api.ts` (CRLF dijaga) | `DmBiFault` ditambah `categoryCodes`, `edited`, `bi`, `biChanged`, `editedBy`, `editedAt`. Tambah `biFaultApi.update(faultCode, patch)` dan `biFaultApi.reset(faultCode)` dengan `auth=true` |
| `frontend/src/features/dm-dashboard/masalah/biRows.ts` | `BiRow` ditambah `categoryCodes`, `edited`, `biChanged`. `toBiRow` membaca field baru. `matchesBiTable` ikut mencari di kode kategori. `BiTableFilter` ditambah `category` |
| `frontend/src/features/dm-dashboard/masalah/biRows.test.ts` | tes untuk field baru |
| `frontend/src/features/dm-dashboard/masalah/MasalahPage.tsx` | kolom Kategori memakai `CategoryCodeBadges` kalau `categoryCodes` terisi, kalau tidak chip BI berlabel "dari BI". Chip "Diedit" di kolom Status |
| `frontend/src/features/dm-dashboard/masalah/MasalahBiToolbar.tsx` | filter kategori (Code 1) |
| `frontend/src/features/dm-dashboard/admin/BiProblems.tsx` | kolom "Aksi" dengan tombol Edit, memuat ulang data setelah simpan, chip "Diedit" dan tanda "BI berubah" |
| `frontend/src/locales/en/ui.json` | terjemahan teks baru |

### Migrasi dan operasional

- Di PC server dan di PC ini jalankan `alembic upgrade head` setelah `git pull`. Tidak ada perubahan pada Task Scheduler atau kolektor.
- `README-BI-SYNC.md` ditambah satu bagian singkat tentang edit lokal dan bahwa edit tidak ikut tertimpa sync.

## Risiko

- Edit disimpan per database. Database PC ini dan database server berbeda, jadi edit di satu tempat tidak muncul di tempat lain.
- `GET` publik membuka hasil edit dan nama admin pengedit (`editedBy`) tanpa login, sama seperti data BI lain di endpoint itu.
- Kategori yang kodenya kemudian dinonaktifkan di katalog tetap tersimpan, dan ditampilkan apa adanya dengan tanda nonaktif. Edit berikutnya akan meminta kode yang masih aktif.
