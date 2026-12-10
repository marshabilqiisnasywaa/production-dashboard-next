# Big Data Table Detail → PostgreSQL → Backend

Panduan implementasi pengambilan **Table Detail** dari dashboard Big Data menggunakan Puppeteer, autentikasi **SSO TeamTalk**, dan job terjadwal. Backend membaca hasil yang sudah disimpan di database, sehingga permintaan pengguna tidak harus membuka dashboard atau login ke sumber lagi.

**Status:** discovery langsung berhasil melalui SSO TeamTalk; Table Detail sudah diambil sebagai JSON/CSV lokal. Adapter produksi, tabel database khusus, command collector terjadwal, dan endpoint backend contoh di bawah **belum diimplementasikan**. Aplikasi saat ini memiliki connector GEAM/ODocs, PostgreSQL, browser agent dan scheduler GEAM; connector tersebut tidak otomatis mendukung dashboard Big Data.

## 1. Sumber data dan akses

Dashboard tujuan:

```text
https://bigdata.myoas.com/datav/displayShare/189845
```

Link SSO yang disediakan untuk dashboard tersebut:

```text
https://sso.myoas.com/siam/login?service=https%3A%2F%2Fsso.myoas.com%2Fsiam%2Foauth2.0%2FcallbackAuthorize%3Foauth20_callbackUrl%3Dhttps%3A%2F%2Fbigdata.myoas.com%2Fdatav-api%2Fv3%2Fauth%2Foauth2&oauth20_state=https%3A%2F%2Fbigdata.myoas.com%2Fdatav%2FdisplayShare%2F189845%3FshareType%3Dtt
```

Ini URL login/callback, **bukan endpoint untuk mengambil Table Detail**. Parameter callback dan state harus mengikuti alur login aplikasi; jika dashboard membuat link baru, ikuti redirect yang dihasilkan dashboard. Jangan mengarang OAuth token atau mengganti callback secara manual.

Browser agent lokal berhasil login melalui SSO TeamTalk dan memverifikasi komponen Table Detail. Widget ID: `2552364`; endpoint pembacaan: `POST /datav-api/v3/widgets/getShareChartDisplayData/2552364`. Respons berada di `payload.resultList`, schema di `payload.columns`, dengan metadata `pageNo`, `pageSize` dan `totalCount`. Pengambilan awal menghasilkan 73 baris, 19 kolom, page 1 / page size 100 / total 73. Seluruh baris dalam respons ini sudah tersimpan; pagination lintas halaman belum diuji karena hasil saat ini kurang dari satu halaman. Ini data pada filter/default dashboard dan izin akun saat pengambilan, bukan bukti seluruh histori sumber.

## 2. Alur sistem

```mermaid
flowchart LR
  A[Scheduler / jalankan manual] --> B[Collector Puppeteer]
  B --> C{Sesi dashboard valid?}
  C -->|Belum| D[SSO TeamTalk pada desktop server]
  D --> E[Dashboard Big Data]
  C -->|Ya| E
  E --> F[Baca Table Detail dan seluruh halaman]
  F --> G[Validasi schema, filter, total dan kunci]
  G --> H[Staging PostgreSQL]
  H --> I[Promosikan snapshot secara atomik]
  I --> J[Backend / API membaca snapshot terakhir yang berhasil]
```

Puppeteer menjalankan browser untuk autentikasi dan akses data dengan izin akun yang tersedia. Scheduler memicu proses collect; scheduler bukan pengganti login. PostgreSQL menyimpan hasil dan riwayat proses. Backend melayani data tersimpan tanpa menjalankan Puppeteer untuk setiap request.

## 3. Kebutuhan mesin collector

- Node.js 24+, npm, PostgreSQL, serta Edge/Chrome terinstal. Repo ini menggunakan `puppeteer-core`, sehingga browser tidak diunduh otomatis.
- Akses jaringan perusahaan/VPN ke Big Data, SSO dan layanan pendukungnya.
- TeamTalk PC aktif dan sudah login memakai akun yang berhak melihat dashboard serta Table Detail.
- Sesi desktop Windows yang bisa menampilkan browser untuk login pertama atau login ulang.
- Akses tulis ke database aplikasi dan penyimpanan lokal untuk profil browser.

Jalankan browser, TeamTalk dan job dengan akun OS yang sama. Job yang berjalan sebagai service akun lain, di server tanpa desktop, atau saat pengguna logout belum tentu dapat memakai one-click TeamTalk. Kondisi tersebut perlu diuji pada lingkungan deployment sebenarnya.

## 4. Login tetap melalui SSO TeamTalk

### Login pertama

1. Buka TeamTalk PC pada mesin collector dan pastikan akun aktif.
2. Jalankan browser agent dengan `headless: false` dan profil khusus sumber ini.
3. Buka dashboard tujuan. Jika diarahkan ke SSO, gunakan alur one-click TeamTalk yang disediakan halaman login.
4. Tunggu sampai callback selesai dan dashboard tujuan benar-benar dapat membaca data.
5. Atur filter yang diperlukan dan buka komponen Table Detail.

Contoh opsi browser untuk adapter yang akan dibuat:

```js
const browser = await puppeteer.launch({
  executablePath: process.env.BROWSER_EXECUTABLE,
  headless: false,
  userDataDir: ".local/bigdata/profiles/table-detail-189845",
});
```

Kode ini hanya menunjukkan konfigurasi profil; belum berisi penanganan redirect, login, discovery tabel atau collector. Pola one-click di connector GEAM menggunakan tombol `#ttOneClickBtn`; selector tersebut harus diperiksa ulang pada SSO Big Data, bukan diasumsikan selalu sama.

### Job berikutnya

Gunakan kembali profil browser yang sama, buka dashboard dan cek validitas sesi. Sesi dapat kedaluwarsa atau dicabut kapan pun. Keberadaan cookie maupun file profil tidak membuktikan login masih valid.

Validasi setidaknya origin/path akhir, respons data yang terautentikasi, dan keberadaan komponen Table Detail. HTTP 200 saja tidak cukup: server dapat mengembalikan HTML login atau pesan error dengan status tersebut.

Jika sesi habis, coba alur resmi TeamTalk secara terbatas. Jika perlu tindakan pengguna, tandai `auth_required`, hentikan job, dan pertahankan snapshot terakhir yang berhasil. Jangan membuat loop login tanpa batas atau mengganti data database dengan halaman login.

**Headless bukan jaminan:** setelah sesi valid, mode headless boleh dievaluasi. Jika bridge TeamTalk atau dashboard memerlukan browser terlihat, gunakan sesi desktop. Profil Chromium tidak boleh diasumsikan portabel ke mesin/akun OS lain; login ulang pada host baru.

## 5. Menentukan cara mengambil Table Detail

Jangan langsung mengambil seluruh teks dashboard atau hanya baris tabel yang tampak. Dashboard dapat memakai pagination, iframe, virtual scrolling, atau data yang baru dimuat setelah filter dipilih.

### Prioritas: respons data yang dipakai komponen

1. Pasang listener request/response **sebelum** membuka dashboard atau menekan tombol refresh/filter.
2. Pilih Table Detail dan jalankan filter yang memang diperlukan.
3. Identifikasi respons JSON yang isinya cocok dengan tabel. Catat origin, path, metode, parameter pagination, filter, struktur kolom dan metadata total.
4. Bedakan request data, konfigurasi dashboard, agregasi chart, autentikasi dan telemetri. Jangan replay semua request yang terlihat.
5. Cocokkan contoh baris dan jumlahnya dengan tampilan serta export resmi bila tersedia.

Jika endpoint terverifikasi, collector dapat mengikuti request baca tersebut **di dalam konteks browser yang sudah login**, menggunakan cookie, token atau CSRF yang memang diberikan aplikasi. `fetch` Node.js tidak otomatis mewarisi sesi Puppeteer. Jangan memindahkan token ke source code atau menganggap endpoint JSON bebas diakses tanpa SSO.

Metode request dapat GET atau POST; tentukan dari observasi. POST tidak otomatis berarti mutasi, tetapi hanya request pembacaan yang telah dipastikan aman yang boleh diulang. Mekanisme token/CSRF dan izin tetap harus dipatuhi.

### Fallback: DOM tabel

Jika data JSON tidak tersedia, evaluasi pembacaan DOM pada komponen atau iframe yang tepat. Selector, cara pindah halaman dan identitas tabel harus terverifikasi. Baris yang terlihat pada virtual scrolling tidak mewakili seluruh dataset. Bila kelengkapan tidak dapat dibuktikan, tandai belum didukung dan minta developer menambahkan adapter.

### Konfigurasi hasil discovery

| Informasi | Yang harus dicatat |
| --- | --- |
| Identitas sumber | Dashboard `189845`, komponen Table Detail yang benar |
| Schema | Nama field sumber, tipe data, alias dan field wajib |
| Filter | Nilai filter, cakupan akun, tanggal dan zona waktu |
| Pagination | Nomor halaman/cursor, ukuran halaman dan kondisi akhir |
| Total | Metadata total yang dapat dibandingkan dengan hasil |
| Identitas baris | ID bisnis atau kombinasi field unik yang stabil |
| Autentikasi | Indikator sesi valid, expired dan kebutuhan interaksi |

Mapping field hasil inspeksi tersedia pada bagian hasil verifikasi di bawah. Widget harus tetap diverifikasi berdasarkan nama, schema dan ID; perubahan dashboard dapat mengganti ID atau field kalkulasi.

## 6. Collect lengkap dan normalisasi

Satu job harus memulihkan filter yang disepakati, mengambil seluruh halaman dalam scope itu, menormalisasi data dan memvalidasi kelengkapannya sebelum mengubah snapshot aktif.

Aturan yang perlu diimplementasikan:

- Pagination mengikuti metadata asli; deteksi halaman berulang, cursor macet, batas maksimum dan respons terpotong. Mencapai batas pengaman berarti **gagal lengkap**, bukan sukses parsial.
- Jika sumber berubah di tengah pagination, gunakan snapshot/version token bila tersedia. Jika tidak ada, terapkan pembacaan stabil/retry terbatas dan jangan mengklaim konsistensi transaksi sumber yang tidak disediakan upstream.
- Simpan kode/ID sebagai teks agar nol di depan tidak hilang. Tentukan parsing angka/desimal, tanggal dan nilai kosong berdasarkan schema.
- Gunakan ID bisnis yang stabil. Jangan menggunakan urutan baris atau hash seluruh isi sebagai identitas: perubahan Qty dapat terlihat seperti baris baru.
- Kunci duplikat yang tidak dijelaskan oleh schema harus menghentikan publikasi atau ditangani dengan aturan eksplisit. Jangan menjumlahkan baris secara diam-diam.
- Pastikan schema wajib, scope filter, jumlah halaman dan total sesuai. Perubahan nama/tipe field harus menghasilkan error yang dapat ditindaklanjuti.

Data kosong boleh valid hanya setelah autentikasi, filter dan kelengkapan respons terbukti. Tampilan kosong karena gagal login, timeout atau salah komponen tidak boleh dianggap snapshot kosong yang sah.

## 7. Penyimpanan database

**Usulan schema**, belum merupakan migrasi dalam repo:

| Tabel | Isi |
| --- | --- |
| `bigdata_sources` | URL, komponen, filter, schema dan versi konfigurasi |
| `bigdata_sync_runs` | Waktu mulai/selesai, status, jumlah baris, error tersanitasi |
| `bigdata_snapshots` | Metadata snapshot, status kelengkapan dan scope |
| `bigdata_records` | Baris per snapshot, kunci bisnis, payload JSONB atau kolom bertipe |
| `bigdata_active_snapshots` | Pointer snapshot aktif untuk setiap sumber/scope |

Constraint minimum: unik `(source_id, scope_key)` pada pointer aktif dan `(snapshot_id, record_key)` pada records. Snapshot, records dan sumber memakai foreign key yang sesuai. Buat indeks filter/pagination setelah schema serta pola query backend diketahui; jangan mengasumsikan JSONB saja cukup untuk semua kebutuhan.

### Promosi snapshot

1. Buat run dengan status `running`; ambil lock per sumber/scope.
2. Simpan hasil ke snapshot staging. Penulisan batch boleh dilakukan bertahap, tetapi snapshot staging belum terlihat oleh pembaca.
3. Validasi semua halaman dan records.
4. Dalam satu transaksi database, tandai snapshot lengkap, pindahkan pointer aktif dan tandai run berhasil.
5. Jika gagal, jangan pindahkan pointer. Tandai run gagal dan lakukan retensi staging lama melalui proses terpisah.

Dengan pola ini, backend melihat snapshot lama yang lengkap atau snapshot baru yang lengkap, bukan campuran keduanya. Baris yang hilang dari snapshot baru otomatis tidak muncul pada pembacaan snapshot aktif; tidak perlu menghapus data lama sebelum collect selesai.

Penghilangan baris hanya berlaku dalam **scope yang sama**. Mengganti filter dari seluruh gudang menjadi satu gudang tidak membuktikan data gudang lain dihapus upstream. Gunakan scope/version konfigurasi yang jelas.

Untuk tabel operasional yang memerlukan UPSERT, gunakan kunci bisnis dan transaksi; mark-and-sweep/nonaktifkan baris yang absen hanya setelah full snapshot lengkap untuk scope yang sama. Jangan menandai data hilang setelah kegagalan sebagian halaman.

## 8. Job manual dan penjadwalan

Pola yang disarankan adalah satu fungsi `collect(sourceId)` yang dipanggil baik oleh tombol manual maupun scheduler. Keduanya memakai lock dan validasi yang sama.

Kebutuhan awal dapat mengikuti **08:00 WIB dan tiap 10 menit selama 24 jam**. Jika sumber tidak memiliki API delta atau penanda perubahan yang terverifikasi, interval 10 menit tetap merupakan pembacaan penuh, bukan incremental sync.

### Jika diintegrasikan ke platform ini

Gunakan scheduler internal yang sudah berjalan bersama server, tetapi tambahkan dispatcher/job Big Data tersendiri. Scheduler aktif saat ini memproses integrasi GEAM; URL Big Data tidak bisa langsung dimasukkan dan dianggap didukung. Pisahkan collect-ke-database dari publikasi ODocs agar job ini tidak memerlukan sheet tujuan.

Tidak perlu menambah Windows Task Scheduler atau cron OS jika scheduler internal menjadi pemilik jadwal. Jangan mengaktifkan dua scheduler untuk sumber yang sama.

### Jika menjadi collector mandiri

Di Linux, ekspresi cron `*/10 * * * *` berarti setiap 10 menit dan sudah mencakup pukul 08:00 jika timezone scheduler WIB. Jangan menambah job 08:00 yang identik sehingga terjadi collect ganda. Jika 08:00 merupakan job khusus, bedakan mode dan gunakan deduplikasi slot/lock. SSO TeamTalk pada Linux/headless belum diverifikasi.

Di Windows, Task Scheduler dapat dipakai untuk collector mandiri. Jika one-click memerlukan desktop, pilih konteks akun yang sedang login dan gunakan akun OS yang sama dengan TeamTalk serta profil browser. Mode tanpa login desktop harus diuji, bukan diasumsikan bekerja.

Belum ada perintah `bigdata:collect` atau `bigdata:login` dalam `package.json`. Developer perlu membuat entry point terlebih dahulu sebelum mendaftarkan command pada cron/Task Scheduler.

### Pengamanan job

- Lock database per sumber/scope mencegah tabrakan job manual, jadwal dan beberapa proses. Jangan membuka profil Chromium yang sama dari dua browser sekaligus.
- Tetapkan timeout, retry terbatas dengan backoff, batas halaman/baris dan status `auth_required`.
- Jika job lebih lama dari interval, jangan memulai job paralel. Gabungkan/lewati slot sesuai kebijakan yang dicatat.
- Persist waktu jadwal dan hasil terakhir. Setelah restart, tandai run terputus; hindari menjalankan ulang semua slot lama tanpa batas.
- Jangan menggunakan snapshot lama sebagai bukti collect baru berhasil. Bedakan waktu upaya terakhir dan waktu data terakhir berhasil diperbarui.

## 9. Data untuk backend

Backend sebaiknya membaca database melalui service/repository sendiri, menggunakan akun baca dengan hak minimum. Opsi kedua adalah API internal dari service collector. Endpoint berikut adalah **kontrak usulan**, belum tersedia:

```http
GET /api/v1/bigdata/sources/{sourceId}/records?limit=100&cursor=...
GET /api/v1/bigdata/sources/{sourceId}/status
```

Respons minimal memuat `sourceId`, `snapshotId`, `scope`, `lastSuccessfulSyncAt`, `total`, `items`, `nextCursor` dan indikator stale. Nama field item mengikuti schema Table Detail yang sudah diverifikasi; jangan membuat mapping bisnis sebelum inspeksi sumber.

Pagination harus terikat ke `snapshotId` dengan urutan stabil. Jika pointer aktif berubah di tengah pagination, jangan mencampur halaman dua snapshot. Terapkan retensi agar snapshot yang masih dipakai cursor tidak langsung dibuang, atau kembalikan error cursor kedaluwarsa secara jelas.

Jika collect gagal, backend dapat tetap melayani snapshot terakhir dengan status stale dan waktu update sebenarnya. Jika belum pernah ada snapshot sukses, kembalikan status data belum tersedia; jangan menyajikan daftar kosong sebagai keberhasilan. Lindungi API dengan autentikasi backend; jangan memberikan cookie SSO TeamTalk ke client.

## 10. Konfigurasi adapter yang perlu ditambahkan

Nama `BIGDATA_*` berikut adalah **usulan**, belum dibaca runtime saat ini:

| Variabel | Fungsi | Contoh |
| --- | --- | --- |
| `BIGDATA_SOURCE_URL` | URL dashboard tujuan | URL dashboard pada bagian 1 |
| `BIGDATA_SSO_URL` | Entry SSO jika perlu; utamakan redirect dashboard | Link SSO pada bagian 1 |
| `BIGDATA_PROFILE_DIR` | Profil Chromium khusus sumber | `.local/bigdata/profiles/table-detail-189845` |
| `BIGDATA_COMPONENT_ID` | Komponen Table Detail | `<HASIL_DISCOVERY>` |
| `BIGDATA_FILTERS_JSON` | Filter dan scope yang disepakati | `<HASIL_DISCOVERY>` |
| `BIGDATA_TIMEOUT_MS` | Batas waktu satu job | `300000` sebagai nilai awal untuk diuji |
| `BIGDATA_MAX_ROWS` | Pengaman jumlah baris | `50000` sebagai nilai awal, bukan batas dashboard terverifikasi |

Gunakan `DATABASE_URL` dan `BROWSER_EXECUTABLE` yang sudah ada. Integrasi adapter perlu memasukkan origin Big Data ke validasi sumber/allowlist terkait, bukan hanya menambah URL di UI. Bila browser membatasi request, sertakan origin SSO, callback, asset dan bridge TeamTalk yang benar-benar terlihat pada login resmi. Bridge yang dibutuhkan harus berasal dari konfigurasi/observasi terverifikasi, bukan menonaktifkan pemeriksaan TLS atau seluruh pembatasan origin.

Cookie, token, raw response, screenshot tabel dan profil browser adalah data lokal yang berpotensi sensitif. Simpan di folder diabaikan Git, batasi hak akses, dan sanitasi log. Jangan menyimpan token autentikasi di payload records bisnis.

## 11. Pemetaan pekerjaan developer

| Pekerjaan | Dasar yang sudah ada | Tambahan Big Data |
| --- | --- | --- |
| Browser agent | `src/connectors/browser.mjs` | Profil khusus, pemeriksaan sesi dan alur dashboard |
| One-click SSO | Pola di `src/connectors/geam-workspace.mjs` | Verifikasi selector, redirect dan callback Big Data |
| Discovery/collect | Adapter GEAM ExtJS | Adapter komponen Table Detail dan endpoint yang terverifikasi |
| Database | `src/db.mjs`, migrasi `db/` | Migrasi sumber/run/snapshot/records/pointer Big Data |
| Scheduler | `src/geam-schedule.mjs` | Job collect Big Data yang independen dari publikasi sheet |
| Backend/API | Express di `src/app.mjs` | Repository/API snapshot, otorisasi dan pagination |
| UI | Data Source dan Integrasi GEAM | Registrasi connector dan tampilan status Big Data bila diperlukan |

Jangan memakai `src/worker.mjs` sebagai command Big Data siap pakai: worker tersebut adalah mode historis, dinonaktifkan secara default, dan belum memiliki adapter ini.

## 12. Checklist penerimaan

- [ ] Dashboard dan komponen Table Detail yang dimaksud sudah dipastikan setelah SSO.
- [ ] Login pertama dan login ulang tetap memakai TeamTalk resmi; sesi expired menghasilkan status yang jelas.
- [ ] Endpoint/DOM, schema, kunci baris, filter, total dan pagination dicatat tanpa menyimpan token di repo.
- [ ] Hasil seluruh halaman cocok dengan data sumber pada scope yang sama; snapshot parsial ditolak.
- [ ] Collect ulang tidak menggandakan records; perubahan isi memperbarui hasil berdasarkan kunci yang stabil.
- [ ] Data hilang dan snapshot kosong yang sah ditangani tanpa menghapus data akibat gagal autentikasi/filter.
- [ ] Kegagalan collect tidak mengubah snapshot aktif dan dapat dilihat sebagai stale oleh backend.
- [ ] Job manual/jadwal memakai lock yang sama; restart dan durasi melewati interval tidak menghasilkan job paralel.
- [ ] Backend membaca snapshot konsisten, dengan pagination, autentikasi dan waktu update sebenarnya.
- [ ] Uji jadwal dilakukan pada akun Windows/desktop/TeamTalk yang akan dipakai saat operasional.

Discovery telah menjalankan login SSO TeamTalk dan membaca Table Detail secara langsung. Belum ada migrasi, pemasangan cron, atau penulisan data Big Data ke database. Langkah berikutnya adalah implementasi adapter produksi berdasarkan hasil discovery, pemulihan filter, dan uji pagination serta sesi expired.


## 13. Hasil verifikasi Table Detail

Login SSO TeamTalk berhasil pada browser agent lokal. Data dibaca dari respons komponen, bukan scraping baris yang sedang terlihat atau mengambil chart agregasi lain.

| Field sumber | Label komponen |
| --- | --- |
| `is_failure_code` | Generate fault code? |
| `failure_name` | Fault Category Name |
| `fault_date` | Fault start time |
| `TryO9LdLroC9LjTX` | DT Status |
| `sys_code` | Cable Number |
| `GNTYTD7nSlk0AXF0` | DM Area |
| `rpt_user` | Leader Problem |
| `fault_code` | Trouble sheet number |
| `device_code` | Asset Code |
| `device_name` | Asset Name |
| `fault_describe` | Description of fault phenomena |
| `exe_user` | Repairer |
| `ques_name` | Questions |
| `reason_name` | Cause |
| `solution_name` | Solution |
| `pending_memo` | Failure Cause Analysis |
| `workshop` | workshop |
| `sum(accept_time)` | Response Time |
| `sum(fault_time)` | DT |

`fault_code` terisi dan unik pada 73 records yang diambil. Keunikan ini baru terverifikasi untuk snapshot tersebut; validasi ulang sebelum menggunakannya sebagai kunci bisnis permanen. Field kalkulasi `TryO9LdLroC9LjTX` dan `GNTYTD7nSlk0AXF0` berasal dari dashboard; pertahankan mapping eksplisit ke DT Status dan DM Area. Jangan mencocokkan berdasarkan urutan kolom saja.

Hasil lokal (diabaikan Git):

- `.local/bigdata-detail/table-detail.json`: metadata dan 73 records dengan nama field sumber.
- `.local/bigdata-detail/table-detail.csv`: 19 kolom, label header komponen, UTF-8 BOM.
- `.local/bigdata-detail/table-detail-schema.json`: schema dan informasi kelengkapan respons.

File data/profil browser tidak disertakan dalam repo. API pembacaan menggunakan POST dan konteks sesi terautentikasi; body/filter/header sesi perlu ditangkap serta dipulihkan oleh adapter, bukan memanggil endpoint tanpa autentikasi. Tidak ada request ekspor seluruh histori atau perubahan filter yang dilakukan.
