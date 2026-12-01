// Sumber: Preparation_IWC_Limited.xlsx (IWC Limited edition launch readiness).
// Dibuat dari Excel oleh script, JANGAN diketik ulang. NIK karyawan sengaja tidak disertakan.
// Teks multi-baris memakai "\n"; render dengan white-space: pre-line.

export type IwcStatus = "Complete" | "UnComplete";
export type IwcCategory = "Man" | "Machine" | "Material" | "Material Pre assembly" | "Methode" | "Environment";

/** Satu baris "Inventaris sumber daya peluncuran model" (sheet Inventaris H-3). */
export type IwcChecklistItem = {
  id: string;
  category: IwcCategory;
  subject: string;       // kolom Details
  requirement: string;   // Kebutuhan sumber daya
  current: string;       // Sumber Daya yang ada
  followPoint: string;   // Poin Follow
  deadline: string;      // yyyy-mm-dd
  follower: string;      // PIC yang follow
  status: IwcStatus;
};

export type IwcStationSection = "Pra instalasi" | "Instalasi" | "Testing" | "External";

/** Satu stasiun model baru (Madrid) dengan operator yang saat ini memegang stasiun model lama (Latte-M). */
export type IwcStation = {
  id: string;
  section: IwcStationSection;
  no: string;                 // NO SOP model baru
  process: string;            // Nama proses model baru
  keyPosition: boolean;       // Apakah POS penting
  operator: string | null;    // operator yang dipasang (null = belum ada)
  oldSop: string | null;      // NO SOP stasiun model lama yang dipegang operator
  oldProcess: string | null;
  similarity: number;         // 0..1, kesamaan stasiun lama vs baru
  certified: boolean;         // Apakah memiliki sertifikat
  remark: string | null;
};

export type IwcPrecaution = { id: string; process: string; reason: string; action: string };
export type IwcMaterialDiff = { id: string; part: string; codeL4: string; codeL5: string; noteL4: string; noteL5: string };
export type IwcBtbCheck = { id: string; name: string; ng: number; ok: number };
export type IwcTrainingSession = { id: string; date: string; shift: string; category: string; title: string; trainer: string; participants: string; week: string; status: string };

/** Aturan dari komentar sel di sheet Pengaturan Posisi: stasiun penting dengan kesamaan < 50% harus atur ulang personel atau training lebih awal. */
export const KEY_STATION_MIN_SIMILARITY = 0.5;
export const READINESS_TARGET_PERCENT = 100;
/** Snapshot checklist diambil pada H-3 dengan deadline 15-16 Jul 2026. */
export const IWC_SNAPSHOT_LABEL = "H-3";

export const iwcChecklist: IwcChecklistItem[] = [
  {
    "id": "IWC-01",
    "category": "Man",
    "subject": "Direct",
    "requirement": "Lini Pertama：\nStandart capacity man power 38,man power\nPerakitan 20\nTesting 18",
    "current": "Lini Kedua：TAC604 CB4 standart Manpower 45\nPerakitan 30 orang\nTesting：15 orang",
    "followPoint": "Kelebihan man power akan di atur frezze",
    "deadline": "2026-07-15",
    "follower": "Ramdani",
    "status": "Complete"
  },
  {
    "id": "IWC-02",
    "category": "Man",
    "subject": "Pengaturan Posisi",
    "requirement": "Posisi dan personil yang sesuai daftar",
    "current": "Pengatiran Posisi berdasarkan kesesuaian pos\n1, 100% = 38 Orang",
    "followPoint": "Operator dari line yang multi skill tinggal proses adaptasi",
    "deadline": "2026-07-15",
    "follower": "Ahmad",
    "status": "Complete"
  },
  {
    "id": "IWC-03",
    "category": "Man",
    "subject": "Leader",
    "requirement": "",
    "current": "Ahmad",
    "followPoint": "/",
    "deadline": "2026-07-15",
    "follower": "Ramdani",
    "status": "Complete"
  },
  {
    "id": "IWC-04",
    "category": "Man",
    "subject": "Assisten",
    "requirement": "",
    "current": "Instalasi : Maskur\nTesting : Ipan",
    "followPoint": "Ready",
    "deadline": "2026-07-15",
    "follower": "Ramdani",
    "status": "Complete"
  },
  {
    "id": "IWC-05",
    "category": "Man",
    "subject": "Service",
    "requirement": "Sop servis",
    "current": "Sudah di rivew",
    "followPoint": "Series",
    "deadline": "2026-07-15",
    "follower": "Ricky aditiya/Afdhal",
    "status": "Complete"
  },
  {
    "id": "IWC-06",
    "category": "Man",
    "subject": "Service",
    "requirement": "Operator team servis",
    "current": "Di atur leader service",
    "followPoint": "Mengikuti line sebelumnya",
    "deadline": "2026-07-15",
    "follower": "Ricky aditiya",
    "status": "Complete"
  },
  {
    "id": "IWC-07",
    "category": "Man",
    "subject": "Safety Batery",
    "requirement": "Man Power Berhubungan Dengan Batery",
    "current": "lini pertama selisih / Orang :\nSudah ready",
    "followPoint": "Melakukan training ulang mengenai safety batery",
    "deadline": "2026-07-15",
    "follower": "Ahmad",
    "status": "Complete"
  },
  {
    "id": "IWC-08",
    "category": "Man",
    "subject": "Pos penting",
    "requirement": "Pos penting tipe baru External ;\n1. External 2 = 3 Orang\n2.All sampling =1 Orang\n3.Pemilahan = 2 Orang",
    "current": "lini pertama selisih / Orang :\nSudah ready",
    "followPoint": "Training dan kappa",
    "deadline": "2026-07-15",
    "follower": "Soli/Ahmad",
    "status": "UnComplete"
  },
  {
    "id": "IWC-09",
    "category": "Man",
    "subject": "Pos penting",
    "requirement": "Pos penting tipe baru BTB ;\n1. Buckling BTB 6 Orang\n2.RF Kabel 1 Orang",
    "current": "lini pertama selisih / Orang :\nSudah ready",
    "followPoint": "Training BTB perpindahan dari manual ke mesin ( series )",
    "deadline": "2026-07-15",
    "follower": "Ahmad",
    "status": "Complete"
  },
  {
    "id": "IWC-10",
    "category": "Man",
    "subject": "Pos sementara",
    "requirement": "Pemilahan",
    "current": "1.Pemilahan top cover airtigness\n2.Pemilahan molding masalah sub main mic",
    "followPoint": "NG Rate sementara\n1.NG Airtigness 16/327 4.8%\n2.NG Molding Z2 367/711 51%",
    "deadline": "2026-07-15",
    "follower": "Afdhal",
    "status": "Complete"
  },
  {
    "id": "IWC-11",
    "category": "Man",
    "subject": "Pos sementara",
    "requirement": "All sampling",
    "current": "Sedang dalam konfirmasi",
    "followPoint": "Menggunakan all sampling 1 MP",
    "deadline": "2026-07-15",
    "follower": "Soli",
    "status": "UnComplete"
  },
  {
    "id": "IWC-12",
    "category": "Machine",
    "subject": "Mesin Baru",
    "requirement": "Apakah personel memiliki kebutuhan pelatihan?",
    "current": "Tidak ada",
    "followPoint": "Terkonfirmasi ME",
    "deadline": "2026-07-15",
    "follower": "Anton ME",
    "status": "Complete"
  },
  {
    "id": "IWC-13",
    "category": "Machine",
    "subject": "Tools baru",
    "requirement": "Apakah ada perlengkapan/peralatan baru yang diimpor, apakah personel memiliki kebutuhan pelatihan",
    "current": "Tidak ada",
    "followPoint": "Terkonfirmasi ME",
    "deadline": "2026-07-15",
    "follower": "Anton ME",
    "status": "Complete"
  },
  {
    "id": "IWC-14",
    "category": "Material",
    "subject": "Materal servis",
    "requirement": "Kebutuhan material apa saja",
    "current": "apakah material back up/ servis sudah tiba di pabrik indonesia",
    "followPoint": "Series IWC",
    "deadline": "2026-07-15",
    "follower": "Irfan Nurcholis",
    "status": "Complete"
  },
  {
    "id": "IWC-15",
    "category": "Material",
    "subject": "Kebutuhan warna/First shipment",
    "requirement": "Berapa QTT dan berapa warna yang di jalankan",
    "current": "Etimasi jalan 400 terlebih dahulu",
    "followPoint": "Masih konfirmasi",
    "deadline": "2026-07-16",
    "follower": "Rachel",
    "status": "UnComplete"
  },
  {
    "id": "IWC-16",
    "category": "Material",
    "subject": "Material khusus",
    "requirement": "Apakah ada bahan yang memerlukan kontrol khusus? (seperti layar fleksibel, bahan yang mudah tercampur, dll.)",
    "current": "Tidak ada",
    "followPoint": "Tidak ada",
    "deadline": "2026-07-15",
    "follower": "Ramdani",
    "status": "Complete"
  },
  {
    "id": "IWC-17",
    "category": "Material Pre assembly",
    "subject": "Batery",
    "requirement": "Apakah terdapat proses repair ?",
    "current": "Apakah fixture dan eop sudah tersedia ?",
    "followPoint": "Terdapat proses repair",
    "deadline": "2026-07-15",
    "follower": "Afdhal PE",
    "status": "Complete"
  },
  {
    "id": "IWC-18",
    "category": "Material Pre assembly",
    "subject": "PCB",
    "requirement": "Apakah terdapat proses repair ?",
    "current": "Apakah fixture dan eop sudah tersedia ?",
    "followPoint": "Terdapat proses repair",
    "deadline": "2026-07-15",
    "follower": "Afdhal PE",
    "status": "Complete"
  },
  {
    "id": "IWC-19",
    "category": "Material Pre assembly",
    "subject": "Top Cover",
    "requirement": "Apakah terdapat proses pre aseembly",
    "current": "Apakah fixture dan eop sudah tersedia ?",
    "followPoint": "Tidak ada proses pre assembly top cover",
    "deadline": "2026-07-15",
    "follower": "Afdhal PE",
    "status": "Complete"
  },
  {
    "id": "IWC-20",
    "category": "Methode",
    "subject": "SOP",
    "requirement": "Apakah masing masing sudah selesai review SOP",
    "current": "Apakah SOP sudah selesai review",
    "followPoint": "Series",
    "deadline": "2026-07-15",
    "follower": "Jaes",
    "status": "Complete"
  },
  {
    "id": "IWC-21",
    "category": "Methode",
    "subject": "Pengujian SOP",
    "requirement": "Apakah semua ass spv/leader/asisten yang bertanggung jawab atas model baru dapat menyelesaikan penilaian proses sebelum lini dimulai",
    "current": "apakah sudah melakukan pengujian",
    "followPoint": "Leader melakukan trial",
    "deadline": "2026-07-16",
    "follower": "Ramdani",
    "status": "UnComplete"
  },
  {
    "id": "IWC-22",
    "category": "Methode",
    "subject": "Input output SOP",
    "requirement": "apakah versi pertama input output sudah ada dan sudah di print out?",
    "current": "Versi pertama masih dalam pembuatan, hari pertama jalan sudah ada",
    "followPoint": "Series",
    "deadline": "2026-07-15",
    "follower": "Ramdani",
    "status": "Complete"
  },
  {
    "id": "IWC-23",
    "category": "Methode",
    "subject": "Point resiko",
    "requirement": "Apakah sudah di masukan ke dalam sop",
    "current": "Point resiko harus di masukan ke dalam sop",
    "followPoint": "Series",
    "deadline": "2026-07-15",
    "follower": "Ramdani",
    "status": "Complete"
  },
  {
    "id": "IWC-24",
    "category": "Methode",
    "subject": "Poin perhatian",
    "requirement": "PE memberikan Poin penting , baik struktur maupun elektrik",
    "current": "Sudah masuk ke dalam sop",
    "followPoint": "Series",
    "deadline": "2026-07-15",
    "follower": "Afdhal PE",
    "status": "Complete"
  },
  {
    "id": "IWC-25",
    "category": "Methode",
    "subject": "CCTV",
    "requirement": "Apakah CCTV sudah mengarah ke pos yang di tentukan\n1.Pemasangan batery dan represing\n2.Pemasangan kamera depan\n3.Pemasangan batery cover",
    "current": "Melakukan pengecekan dengan aktual pemasangan cctv dan posisioning nya",
    "followPoint": "CCTV Belom mengarah ke pos pemasangan batery cover",
    "deadline": "2026-07-15",
    "follower": "Fajrul",
    "status": "UnComplete"
  },
  {
    "id": "IWC-26",
    "category": "Environment",
    "subject": "ESD",
    "requirement": "Pengecheckan ESD sudah dilakukan",
    "current": "Line masih proses building di503",
    "followPoint": "Done ( akan di upload di QMS )",
    "deadline": "2026-07-16",
    "follower": "Dian P",
    "status": "UnComplete"
  },
  {
    "id": "IWC-27",
    "category": "Environment",
    "subject": "Perlindungan baret gompal",
    "requirement": "apakah perlindungan baret gompal sudah di inspeksi dan sudah direview",
    "current": "Line masih proses building di503",
    "followPoint": "Mengatur management untuk persiapan line",
    "deadline": "2026-07-16",
    "follower": "Dian P",
    "status": "UnComplete"
  },
  {
    "id": "IWC-28",
    "category": "Environment",
    "subject": "5S",
    "requirement": "apakah line sudah di inspeksi 5s dan lolos",
    "current": "Line masih proses building di503",
    "followPoint": "Temuan inspeksi belom semua di perbaiki",
    "deadline": "2026-07-16",
    "follower": "Dian P",
    "status": "UnComplete"
  },
  {
    "id": "IWC-29",
    "category": "Environment",
    "subject": "Trial",
    "requirement": "apakah lini sudah di lakukan uji coba",
    "current": "Trial divisi di lakukan H-2",
    "followPoint": "Trial sudah selesai Instlasi",
    "deadline": "2026-07-16",
    "follower": "Ramdani",
    "status": "UnComplete"
  }
];

export const iwcStations: IwcStation[] = [
  {
    "id": "STN-01",
    "section": "Pra instalasi",
    "no": "2",
    "process": "Pemasangan lensa 1",
    "keyPosition": false,
    "operator": "TASYA DARMAYANTI",
    "oldSop": "SOP 02",
    "oldProcess": "Pemasangan lensa 1",
    "similarity": 0.8,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-02",
    "section": "Pra instalasi",
    "no": "3",
    "process": "Pemasangan lensa 2",
    "keyPosition": false,
    "operator": "HALIMATUS SA'DIAH",
    "oldSop": "SOP 2-1",
    "oldProcess": "Pemasangan lensa 2",
    "similarity": 0.8,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-03",
    "section": "Pra instalasi",
    "no": "3-1",
    "process": "Battery cover air thightness",
    "keyPosition": false,
    "operator": null,
    "oldSop": null,
    "oldProcess": null,
    "similarity": 0.3,
    "certified": false,
    "remark": "Belom tentu di gunakan"
  },
  {
    "id": "STN-04",
    "section": "Pra instalasi",
    "no": "4",
    "process": "Prebending FPC",
    "keyPosition": false,
    "operator": "MUHAMMAD SHARUL",
    "oldSop": "SOP 04",
    "oldProcess": "Preintalasi Fingerprint",
    "similarity": 0.3,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-05",
    "section": "Pra instalasi",
    "no": "5",
    "process": "Preinstalasi main camera",
    "keyPosition": false,
    "operator": "MARLINA PUSPITASARI",
    "oldSop": "SOP 01",
    "oldProcess": "Pemilahan Batre cover",
    "similarity": 0.3,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-06",
    "section": "Pra instalasi",
    "no": "6",
    "process": "Preinstalasi flash",
    "keyPosition": false,
    "operator": "FARID APRYANTO",
    "oldSop": "SOP 13",
    "oldProcess": "Pemasangan Antena Board",
    "similarity": 0.3,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-07",
    "section": "Pra instalasi",
    "no": "7",
    "process": "Preinstalasi flicker",
    "keyPosition": false,
    "operator": "FANY FEBRIANY",
    "oldSop": "SOP 14",
    "oldProcess": "Pengancingan RF cable",
    "similarity": 0.3,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-08",
    "section": "Pra instalasi",
    "no": "8",
    "process": "Preinstalasi breathing light",
    "keyPosition": false,
    "operator": "RANI AULIA FITRI",
    "oldSop": "SOP 06",
    "oldProcess": "Preintalasi Antena Board",
    "similarity": 0.3,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-09",
    "section": "Pra instalasi",
    "no": "9",
    "process": "Preinstalasi NFC",
    "keyPosition": false,
    "operator": "YUDISTIA DWI FERNATA",
    "oldSop": "SOP 07",
    "oldProcess": "Preintalasi fpc & Speaker box",
    "similarity": 0.3,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-10",
    "section": "Instalasi",
    "no": "10-1",
    "process": "Pelepasan tape",
    "keyPosition": false,
    "operator": "IMELDA SOFIENNY",
    "oldSop": "SOP 08-2",
    "oldProcess": "Penempelan Waterprof Stiker",
    "similarity": 0.3,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-11",
    "section": "Instalasi",
    "no": "10-2",
    "process": "Top cover air thightness",
    "keyPosition": false,
    "operator": null,
    "oldSop": null,
    "oldProcess": null,
    "similarity": 0.3,
    "certified": false,
    "remark": "Belom tentu di gunakan"
  },
  {
    "id": "STN-12",
    "section": "Instalasi",
    "no": "11",
    "process": "Pemasangan motor",
    "keyPosition": false,
    "operator": "SEPTI NUR ANGRAINI",
    "oldSop": "SOP 09",
    "oldProcess": "Pemasangan Motor & Receiver",
    "similarity": 0.8,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-13",
    "section": "Instalasi",
    "no": "12",
    "process": "Pemasangan mainboard",
    "keyPosition": true,
    "operator": "AIDA KAMILAH NUR AZIZAH",
    "oldSop": "SOP 10",
    "oldProcess": "Pemasangan mainboard",
    "similarity": 0.8,
    "certified": true,
    "remark": null
  },
  {
    "id": "STN-14",
    "section": "Instalasi",
    "no": "13",
    "process": "Pemasangan front camera",
    "keyPosition": true,
    "operator": "VIRA OKTAVIANI",
    "oldSop": "SOP 11",
    "oldProcess": "Pemasangan front camera",
    "similarity": 0.8,
    "certified": true,
    "remark": null
  },
  {
    "id": "STN-15",
    "section": "Instalasi",
    "no": "14",
    "process": "Pengancingan BTB front camera",
    "keyPosition": true,
    "operator": "VIOLITA JASMINE MUQADIMAH",
    "oldSop": "SOP 11-1",
    "oldProcess": "Pengancingan BTB front camera",
    "similarity": 0.8,
    "certified": true,
    "remark": null
  },
  {
    "id": "STN-16",
    "section": "Instalasi",
    "no": "15",
    "process": "Pemasangan speaker BOX",
    "keyPosition": false,
    "operator": "SELA AMELIYA",
    "oldSop": "SOP 16",
    "oldProcess": "Pemasangan speaker BOX",
    "similarity": 0.8,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-17",
    "section": "Instalasi",
    "no": "16",
    "process": "Pemasangan smallboard",
    "keyPosition": true,
    "operator": "WINDA FITRIA",
    "oldSop": "SOP 22",
    "oldProcess": "Pengancingan BTB Fingerprint",
    "similarity": 0.7,
    "certified": true,
    "remark": null
  },
  {
    "id": "STN-18",
    "section": "Instalasi",
    "no": "17",
    "process": "Pengancingan BTB LCD",
    "keyPosition": true,
    "operator": "SRI AYU NENGSIH",
    "oldSop": "SOP 12",
    "oldProcess": "Pengancingan BTB LCD",
    "similarity": 0.8,
    "certified": true,
    "remark": null
  },
  {
    "id": "STN-19",
    "section": "Instalasi",
    "no": "18",
    "process": "Pengancingan U board",
    "keyPosition": true,
    "operator": "SRI HARTATI",
    "oldSop": "SOP 17",
    "oldProcess": "Pengancingan U board",
    "similarity": 0.8,
    "certified": true,
    "remark": null
  },
  {
    "id": "STN-20",
    "section": "Instalasi",
    "no": "19",
    "process": "Pengancingan BTB main camera",
    "keyPosition": true,
    "operator": "TIKA YUNIA MAESANINGRUM",
    "oldSop": "SOP 18",
    "oldProcess": "Pengancingan BTB main camera",
    "similarity": 0.8,
    "certified": true,
    "remark": null
  },
  {
    "id": "STN-21",
    "section": "Instalasi",
    "no": "20",
    "process": "Multi-point BTB multiple compression",
    "keyPosition": false,
    "operator": "SUSI SUSANTI",
    "oldSop": "SOP 15",
    "oldProcess": "Pelurusan RF cable",
    "similarity": 0.3,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-22",
    "section": "Instalasi",
    "no": "21",
    "process": "Current test",
    "keyPosition": false,
    "operator": "KOKOM KOMARIAH",
    "oldSop": "SOP 19",
    "oldProcess": "Current test",
    "similarity": 0.8,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-23",
    "section": "Instalasi",
    "no": "22",
    "process": "Pengancingan BTB Battery",
    "keyPosition": true,
    "operator": "DILLA MEILANA",
    "oldSop": "SOP 20",
    "oldProcess": "Pengancingan BTB Battery",
    "similarity": 0.8,
    "certified": true,
    "remark": null
  },
  {
    "id": "STN-24",
    "section": "Instalasi",
    "no": "23",
    "process": "Multi-point BTB multiple compression",
    "keyPosition": false,
    "operator": "MAUDI APRIYANTI",
    "oldSop": "SOP 21",
    "oldProcess": "Multi-point BTB multiple compression",
    "similarity": 0.8,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-25",
    "section": "Instalasi",
    "no": "24",
    "process": "Pasang Bottom cover",
    "keyPosition": false,
    "operator": "HILMAN ZIDNI",
    "oldSop": "SOP 23",
    "oldProcess": "Pasang Bottom cover",
    "similarity": 0.8,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-26",
    "section": "Instalasi",
    "no": "24-1",
    "process": "Repressing",
    "keyPosition": false,
    "operator": "ADELIA SAFITRI",
    "oldSop": "SOP 08-3",
    "oldProcess": "Pemasangan Fpc Power&Volume",
    "similarity": 0.3,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-27",
    "section": "Instalasi",
    "no": "25",
    "process": "Penyekrupan 2",
    "keyPosition": false,
    "operator": "IIF HAFID SYAIFUDIN",
    "oldSop": "SOP 24",
    "oldProcess": "Penyekrupan 2",
    "similarity": 0.8,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-28",
    "section": "Instalasi",
    "no": "25-1",
    "process": "Airtightness semi-finished test",
    "keyPosition": false,
    "operator": null,
    "oldSop": null,
    "oldProcess": null,
    "similarity": 0.3,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-29",
    "section": "Instalasi",
    "no": "26",
    "process": "CCD test",
    "keyPosition": false,
    "operator": "BELA RAHMADANI",
    "oldSop": "SOP 25",
    "oldProcess": "CCD test",
    "similarity": 0.8,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-30",
    "section": "Instalasi",
    "no": "27",
    "process": "Periksa bulu bintik camera",
    "keyPosition": true,
    "operator": "DEA SUCI AULYA",
    "oldSop": "SOP 26",
    "oldProcess": "Periksa bulu bintik camera",
    "similarity": 0.8,
    "certified": true,
    "remark": null
  },
  {
    "id": "STN-31",
    "section": "Instalasi",
    "no": "28",
    "process": "Periksa bulu bintik battery cover",
    "keyPosition": true,
    "operator": null,
    "oldSop": null,
    "oldProcess": null,
    "similarity": 0.3,
    "certified": true,
    "remark": null
  },
  {
    "id": "STN-32",
    "section": "Instalasi",
    "no": "29",
    "process": "Pasang battery cover",
    "keyPosition": true,
    "operator": "AMANDA INTAN PRAMUDITA",
    "oldSop": "SOP 27",
    "oldProcess": "Pasang battery cover",
    "similarity": 0.8,
    "certified": true,
    "remark": null
  },
  {
    "id": "STN-33",
    "section": "Instalasi",
    "no": "29-1",
    "process": "Whole unit flat press",
    "keyPosition": false,
    "operator": null,
    "oldSop": null,
    "oldProcess": null,
    "similarity": 0.3,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-34",
    "section": "Instalasi",
    "no": "29-2",
    "process": "whole unit flat pressure three",
    "keyPosition": false,
    "operator": null,
    "oldSop": null,
    "oldProcess": null,
    "similarity": 0.3,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-35",
    "section": "Instalasi",
    "no": "30",
    "process": "Flat pressing of decorative parts for the whole unit",
    "keyPosition": false,
    "operator": "RUDIANTO",
    "oldSop": "SOP 28",
    "oldProcess": "Flat pressing of decorative parts for the whole unit",
    "similarity": 0.8,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-36",
    "section": "Testing",
    "no": "31",
    "process": "Camera preview",
    "keyPosition": true,
    "operator": null,
    "oldSop": null,
    "oldProcess": null,
    "similarity": 0.3,
    "certified": true,
    "remark": null
  },
  {
    "id": "STN-37",
    "section": "Testing",
    "no": "31-1",
    "process": "Fingerprint test Samping",
    "keyPosition": false,
    "operator": null,
    "oldSop": null,
    "oldProcess": null,
    "similarity": 0.3,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-38",
    "section": "Testing",
    "no": "32",
    "process": "Function 4 Test",
    "keyPosition": false,
    "operator": "MUHAMMAD HAFIDZ",
    "oldSop": "SOP 30",
    "oldProcess": "Function 4 Test",
    "similarity": 0.8,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-39",
    "section": "Testing",
    "no": "33",
    "process": "Whole machine breathing light test",
    "keyPosition": false,
    "operator": "RADO ADITYA PUTRA",
    "oldSop": "SOP 37",
    "oldProcess": "Gps Test",
    "similarity": 0.3,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-40",
    "section": "Testing",
    "no": "34",
    "process": "Whole machine waterproof test site 1",
    "keyPosition": false,
    "operator": null,
    "oldSop": null,
    "oldProcess": null,
    "similarity": 0.3,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-41",
    "section": "Testing",
    "no": "35",
    "process": "One-stop antenna non-signaling test",
    "keyPosition": false,
    "operator": "MUHAMMAD TEZAR TAWAKAL",
    "oldSop": "SOP 31",
    "oldProcess": "One-stop antenna non-signaling test",
    "similarity": 0.8,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-42",
    "section": "Testing",
    "no": "36",
    "process": "Function 1 Test",
    "keyPosition": false,
    "operator": null,
    "oldSop": null,
    "oldProcess": null,
    "similarity": 0.3,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-43",
    "section": "Testing",
    "no": "37",
    "process": "Function 2 Test",
    "keyPosition": false,
    "operator": "DEA SINTYA",
    "oldSop": "SOP 33",
    "oldProcess": "Function 2 Test",
    "similarity": 0.8,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-44",
    "section": "Testing",
    "no": "38",
    "process": "Audio test",
    "keyPosition": false,
    "operator": "GLENN ANDREAS SUHENDAR",
    "oldSop": "SOP 34",
    "oldProcess": "Audio test",
    "similarity": 0.8,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-45",
    "section": "Testing",
    "no": "39",
    "process": "Dual camera test",
    "keyPosition": false,
    "operator": "BAGUS PRIBADI",
    "oldSop": "SOP 35",
    "oldProcess": "Dual camera test",
    "similarity": 0.8,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-46",
    "section": "Testing",
    "no": "40",
    "process": "Camera test",
    "keyPosition": false,
    "operator": "NUDIN",
    "oldSop": "SOP 36",
    "oldProcess": "Camera test",
    "similarity": 0.8,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-47",
    "section": "Testing",
    "no": "41",
    "process": "LCD Test",
    "keyPosition": false,
    "operator": "JOY ISABELLA",
    "oldSop": "SOP 38",
    "oldProcess": "LCD Test",
    "similarity": 0.8,
    "certified": false,
    "remark": null
  },
  {
    "id": "STN-48",
    "section": "Testing",
    "no": "42",
    "process": "Pemasangan screenguard",
    "keyPosition": true,
    "operator": "INTAN SHABINA MAHARANI",
    "oldSop": "SOP 04-2",
    "oldProcess": "Pemasangan screenguard",
    "similarity": 0.8,
    "certified": true,
    "remark": null
  },
  {
    "id": "STN-49",
    "section": "External",
    "no": "1",
    "process": "Pengecekan battery cover",
    "keyPosition": true,
    "operator": "KINTAN MUTIA",
    "oldSop": "SOP 04-1",
    "oldProcess": "Pengecekan battery cover",
    "similarity": 0.8,
    "certified": true,
    "remark": null
  },
  {
    "id": "STN-50",
    "section": "External",
    "no": "10",
    "process": "Pengecekan top cover",
    "keyPosition": true,
    "operator": "AJENG NOVIANTY",
    "oldSop": "SOP 08-1",
    "oldProcess": "Pengecekan top cover",
    "similarity": 0.8,
    "certified": true,
    "remark": null
  },
  {
    "id": "STN-51",
    "section": "External",
    "no": "43",
    "process": "Pengecekan screenguard",
    "keyPosition": true,
    "operator": "SITI NURHASANI",
    "oldSop": "SOP 39",
    "oldProcess": "Pengecekan screenguard",
    "similarity": 0.8,
    "certified": true,
    "remark": null
  },
  {
    "id": "STN-52",
    "section": "External",
    "no": "44",
    "process": "Assembly and Appearance Inspection 1",
    "keyPosition": true,
    "operator": "ANNISHA ZAHRA",
    "oldSop": "SOP 40",
    "oldProcess": "Assembly and Appearance Inspection 1",
    "similarity": 0.8,
    "certified": true,
    "remark": null
  },
  {
    "id": "STN-53",
    "section": "External",
    "no": "45",
    "process": "Assembly and Appearance Inspection II",
    "keyPosition": true,
    "operator": "AMELIA INDRIANAH",
    "oldSop": "SOP 41",
    "oldProcess": "Assembly and Appearance Inspection II",
    "similarity": 0.8,
    "certified": true,
    "remark": null
  }
];

export const iwcPrecautions: IwcPrecaution[] = [
  {
    "id": "PRC-01",
    "process": "Single screen silicone glue",
    "reason": "Lem silikon yang terlalu banyak akan menyebabkan permukaan perekat rusak setelah dibersihkan",
    "action": "Lem silikon pada layar tunggal harus di-setting sesuai dengan standar SOP penyaluran lem. Efek penyaluran lem ditunjukkan pada gambar. Lem silikon pada layar tunggal tidak boleh digunakan setelah proses pengelapan, untuk menghindari kerusakan permukaan perekat dan kekedapan udara yang buruk."
  },
  {
    "id": "PRC-02",
    "process": "Top cover spray glue",
    "reason": "Tangan tidak boleh mengenai lem saat proses transfer unit, menyebabkan NG airtightness",
    "action": "Setelah penutup atas dipindahkan ke peralatan inspeksi jalur lem setelah penyemprotan lem selesai, Jangan memegang sisi rangka tengah dengan tangan untuk proses pemindahan."
  },
  {
    "id": "PRC-03",
    "process": "Top cover spray glue",
    "reason": "jangan terlalu lama memeriksa kuantitas lem pada mesin, yang menyebabkan jalur lem menjadi mengeras.",
    "action": "Selama inspeksi, inspektur harus menimbang jumlah lem setelah memindai kode pada peralatan pengeluaran. Memindai kode dan melewati stasiun setelah menimbang jumlah lem tidak diperbolehkan, untuk menghindari kegagalan peralatan. Standar bukaan tekanan jalur lem bawah harus diperiksa secara ketat sesuai dengan SOP pengeluaran."
  },
  {
    "id": "PRC-04",
    "process": "pemasangan LCD",
    "reason": "parameter mesin yang tidak konsisten pada proses penekanan ulang peralatan mengakibatkan beberapa jalur perekat tidak terbuka sepenuhnya, sehingga NG airtightness",
    "action": "Saat settingpemasangan layar dan jig pengepres, ME harus menggunakan waterpas untuk menguji kerataan jig. Produksi tidak diperbolehkan sampai jig benar-benar rata. Saat memeriksa kertas yang sensitif terhadap tekanan pada peralatan, gaya 20 kg harus diterapkan untuk memeriksa kerataan jig."
  },
  {
    "id": "PRC-05",
    "process": "Clamping",
    "reason": "Pastikan saat clamping terkunci dan rata jangan ada tumpang tindih",
    "action": "Saat memasang cetakan penahan tekanan, Anda perlu mengencangkan gesper pada kedua sisi cetakan penahan tekanan secara bersamaan."
  },
  {
    "id": "PRC-06",
    "process": "Pasang antena board",
    "reason": "Foam mic tergores",
    "action": "Saat pemasangan antena board pastikan foam tidak tergores seperti pada gambar"
  }
];

/** Perbandingan material Baikal L4 vs Baikal L5. */
export const iwcMaterialDiffs: IwcMaterialDiff[] = [
  {
    "part": "Vibrasi Motor",
    "codeL4": "611607000039",
    "codeL5": "611607000038",
    "noteL4": "Cusion pada vibrasi motor full menutupi permukaan atas vibrasi",
    "noteL5": "Cusion pada vibrasi motor terdapat coakan dan panah pada permukaan atas vibrasi",
    "id": "MAT-01"
  },
  {
    "part": "Flash",
    "codeL4": "621012000512",
    "codeL5": "621012000582",
    "noteL4": "Permukaa depan flash memiliki tulisan\n( FAC328-0 )",
    "noteL5": "Permukaa depan flash memiliki tulisan\n( 2530XL )",
    "id": "MAT-02"
  },
  {
    "part": "Jboard",
    "codeL4": "621022001180",
    "codeL5": "621020001760",
    "noteL4": "Pada permukaa pad coakan berada di sebelah kiri atas dan tengah kanan",
    "noteL5": "Pada permukaa pad coakan berada di sebelah kanan atas dan tengah kiri",
    "id": "MAT-03"
  },
  {
    "part": "Jboard",
    "codeL4": "611627000224",
    "codeL5": "611627000221",
    "noteL4": "Hanya berbeda kode",
    "noteL5": "Hanya berbeda kode",
    "id": "MAT-04"
  }
];

/** Hasil pengecekan BTB. Set 1 = 6 BTB, set 2 = 8 BTB (sheet tidak menyebut model untuk tiap set). */
export const iwcBtbSet1: IwcBtbCheck[] = [
  {
    "id": "BTB1-01",
    "name": "Kamera depan",
    "ng": 0,
    "ok": 20
  },
  {
    "id": "BTB1-02",
    "name": "Kamera belakang utama",
    "ng": 0,
    "ok": 20
  },
  {
    "id": "BTB1-03",
    "name": "Cboard",
    "ng": 0,
    "ok": 20
  },
  {
    "id": "BTB1-04",
    "name": "Lcd",
    "ng": 0,
    "ok": 20
  },
  {
    "id": "BTB1-05",
    "name": "Fingeprint",
    "ng": 0,
    "ok": 20
  },
  {
    "id": "BTB1-06",
    "name": "Batery",
    "ng": 0,
    "ok": 20
  }
];
export const iwcBtbSet2: IwcBtbCheck[] = [
  {
    "id": "BTB2-01",
    "name": "Kamera depan",
    "ng": 0,
    "ok": 20
  },
  {
    "id": "BTB2-02",
    "name": "Kamera belakang utama",
    "ng": 0,
    "ok": 20
  },
  {
    "id": "BTB2-03",
    "name": "Cboard",
    "ng": 0,
    "ok": 20
  },
  {
    "id": "BTB2-04",
    "name": "Kamera telefhoito",
    "ng": 0,
    "ok": 20
  },
  {
    "id": "BTB2-05",
    "name": "Kamera wide angel",
    "ng": 0,
    "ok": 20
  },
  {
    "id": "BTB2-06",
    "name": "Lcd",
    "ng": 0,
    "ok": 20
  },
  {
    "id": "BTB2-07",
    "name": "Fingeprint",
    "ng": 0,
    "ok": 20
  },
  {
    "id": "BTB2-08",
    "name": "Batery",
    "ng": 0,
    "ok": 20
  }
];

export const iwcTrainingSessions: IwcTrainingSession[] = [
  {
    "id": "TRN-01",
    "date": "2026-05-20",
    "shift": "PAGI",
    "category": "Eksternal",
    "title": "Training standart kualitas",
    "trainer": "LINA",
    "participants": "Op Pengecekan External",
    "week": "W21",
    "status": "Done"
  },
  {
    "id": "TRN-02",
    "date": "2026-05-20",
    "shift": "PAGI",
    "category": "Eksternal",
    "title": "Training sample",
    "trainer": "LINA",
    "participants": "Op Pengecekan External",
    "week": "W21",
    "status": "Done"
  },
  {
    "id": "TRN-03",
    "date": "2026-05-20",
    "shift": "PAGI",
    "category": "Eksternal",
    "title": "Ujian Simulasi",
    "trainer": "LINA",
    "participants": "Op Pengecekan External",
    "week": "W21",
    "status": "Done"
  },
  {
    "id": "TRN-04",
    "date": "2026-05-20",
    "shift": "PAGI",
    "category": "Eksternal",
    "title": "Simulasi Kappa",
    "trainer": "LINA",
    "participants": "Op Pengecekan External",
    "week": "W21",
    "status": "Done"
  }
];

/** Proses calon operator eksternal/pemilahan (nama operator sengaja tidak disertakan). */
export const iwcExternalProcesses: string[] = [
  "Pemilahan Top Cover",
  "Pemilahan Bottom Cover",
  "Pemilahan Battery Cover",
  "Eksternal 2 Cek TS & TC",
  "Eksternal 2 Samping & Battery cover",
  "Eksternal 2 Cek Decorative & Visual"
];

// ---------- helper murni ----------
export function readinessOf(items: IwcChecklistItem[]) {
  const total = items.length;
  const complete = items.filter((item) => item.status === "Complete").length;
  return { total, complete, pending: total - complete, percent: total > 0 ? (complete / total) * 100 : null };
}

export const iwcCategories: IwcCategory[] = ["Man", "Machine", "Material", "Material Pre assembly", "Methode", "Environment"];

export function readinessByCategory(items: IwcChecklistItem[]) {
  return iwcCategories.map((category) => {
    const subset = items.filter((item) => item.category === category);
    return { category, ...readinessOf(subset) };
  });
}

/** Stasiun penting yang berisiko: kesamaan di bawah ambang atau belum ada operator. */
export function keyStationRisks(stations: IwcStation[]) {
  return stations.filter(
    (station) => station.keyPosition && (station.similarity < KEY_STATION_MIN_SIMILARITY || !station.operator),
  );
}

export function averageSimilarity(stations: IwcStation[]): number | null {
  if (stations.length === 0) return null;
  return stations.reduce((sum, station) => sum + station.similarity, 0) / stations.length;
}

export function ngRate(check: { ng: number; ok: number }): number | null {
  const total = check.ng + check.ok;
  return total > 0 ? (check.ng / total) * 100 : null;
}
