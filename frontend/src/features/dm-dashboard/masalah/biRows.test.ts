import type { DmBiFault } from "../api";
import {
  NO_BI_TABLE,
  biStatusOf,
  cleanPersonName,
  matchesBiTable,
  splitBiDateTime,
  splitPersons,
  toBiRow,
  toBiRows,
} from "./biRows";

function fault(over: Partial<DmBiFault> = {}): DmBiFault {
  return {
    faultCode: "EAM572612001320",
    isFailureCode: "0",
    failureName: "General Category-General-System-Parameter",
    faultDate: "2026-12-09T14:00:09",
    dtStatus: "Executed",
    sysCode: "TAC20606",
    dmArea: "DM4",
    rptUser: "NURUL FA(I00050009)",
    deviceCode: "N0070013-1",
    deviceName: "automatic lock screw machine",
    faultDescribe: "Mesin multipoint NG",
    exeUser: "SATRIA SETIAWAN(I0008070)",
    quesName: "Nilai ALL press tidak stabil",
    reasonName: "MCN",
    solutionName: "Sensor rusak",
    pendingMemo: "Mengganti sensor",
    workshop: "06车间",
    acceptTime: 1,
    faultTime: 90,
    lastSeenAt: "2026-12-10T10:00:00+07:00",
    dataChangedAt: "2026-12-10T10:00:00+07:00",
    sourceMissing: false,
    categoryCodes: null,
    categoryLabels: null,
    edited: [],
    bi: {},
    biChanged: [],
    editedBy: null,
    editedAt: null,
    ...over,
  };
}

function expectEqual(name: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new Error(`${name}: expected ${e}, got ${a}`);
}

const row = toBiRow(fault());
expectEqual(
  "jam apa adanya dari BI",
  [row.date, row.time],
  ["2026-12-09", "14:00"]
);
expectEqual("jam dengan spasi", splitBiDateTime("2026-12-09 08:05:01"), {
  date: "2026-12-09",
  time: "08:05",
});
expectEqual("jam kosong", splitBiDateTime(null), { date: null, time: null });
expectEqual("jam tidak dikenal", splitBiDateTime("kemarin"), {
  date: null,
  time: null,
});
expectEqual(
  "nama tanpa nomor karyawan",
  cleanPersonName("NURUL FAJRI(I0005354)"),
  "NURUL FAJRI"
);
expectEqual(
  "nama dengan spasi sebelum kurung",
  cleanPersonName("A B (I0001)"),
  "A B"
);
expectEqual(
  "kurung bukan nomor karyawan tetap",
  cleanPersonName("A (Leader)"),
  "A (Leader)"
);
expectEqual("nama kosong", cleanPersonName("  "), null);
expectEqual("beberapa PIC", splitPersons("A (I1), B (I2)"), ["A", "B"]);
expectEqual("PIC kosong", splitPersons(null), []);
expectEqual("input by", row.inputBy, "NURUL FAJRI");
expectEqual("line dari sysCode", row.line, "TAC20606");
expectEqual("kategori", row.categories, [
  "MCN",
  "General Category-General-System-Parameter",
]);
expectEqual(
  "problem dan detail",
  [row.problem, row.problemDetail],
  ["Mesin multipoint NG", "Nilai ALL press tidak stabil"]
);
expectEqual(
  "solusi dari pendingMemo, penyebab dari solutionName",
  [row.solution, row.cause],
  ["Mengganti sensor", "Sensor rusak"]
);
expectEqual("pic", row.pics, ["SATRIA SETIAWAN"]);
expectEqual(
  "dt dan response apa adanya",
  [row.dtMinutes, row.responseMinutes],
  [90, 1]
);

const statuses = [
  "Tobe Accepted",
  "Accepted",
  "Executed",
  "Verified",
  "Withdrawn",
  "Lainnya",
  null,
].map((value) => biStatusOf(value));
expectEqual("pemetaan status", statuses, [
  "open",
  "inProgress",
  "executed",
  "solved",
  "withdrawn",
  "unknown",
  "unknown",
]);
expectEqual(
  "status mentah dipertahankan",
  toBiRow(fault({ dtStatus: "Lainnya" })).statusRaw,
  "Lainnya"
);

const pending = toBiRow(
  fault({
    dtStatus: "Tobe Accepted",
    failureName: null,
    quesName: null,
    reasonName: null,
    solutionName: null,
    pendingMemo: null,
    faultTime: 0,
  })
);
expectEqual(
  "tiket belum dikerjakan",
  [
    pending.categories,
    pending.problemDetail,
    pending.solution,
    pending.cause,
    pending.dtMinutes,
  ],
  [[], null, null, null, 0]
);

const noDescribe = toBiRow(
  fault({ faultDescribe: "  ", quesName: "Hanya pertanyaan" })
);
expectEqual(
  "problem jatuh ke quesName",
  [noDescribe.problem, noDescribe.problemDetail],
  ["Hanya pertanyaan", null]
);
expectEqual(
  "fault time negatif tidak diubah",
  toBiRow(fault({ faultTime: -4 })).dtMinutes,
  -4
);
expectEqual(
  "sourceMissing terbawa",
  toBiRow(fault({ sourceMissing: true })).sourceMissing,
  true
);

const sorted = toBiRows([
  fault({ faultCode: "B", faultDate: "2026-12-09T08:00:00" }),
  fault({ faultCode: "A", faultDate: "2026-12-10T09:00:00" }),
  fault({ faultCode: "C", faultDate: "2026-12-09T08:00:00" }),
]).map((item) => item.faultCode);
expectEqual("terbaru dulu lalu kode", sorted, ["A", "B", "C"]);

const f = (over: Partial<typeof NO_BI_TABLE>) =>
  matchesBiTable(row, { ...NO_BI_TABLE, ...over });
expectEqual("tanpa filter", f({}), true);
expectEqual("filter line cocok", f({ line: "TAC20606" }), true);
expectEqual("filter line tidak cocok", f({ line: "TAC20601" }), false);
expectEqual(
  "filter status",
  [f({ status: "executed" }), f({ status: "open" })],
  [true, false]
);
expectEqual(
  "filter DM area",
  [f({ dmArea: "DM4" }), f({ dmArea: "DM3" })],
  [true, false]
);
expectEqual("cari nomor tiket", f({ search: "eam5726" }), true);
expectEqual("cari nama PIC", f({ search: "satria" }), true);
expectEqual("cari nama aset", f({ search: "lock screw" }), true);
expectEqual("cari tidak ada", f({ search: "tidak-ada" }), false);

const edited = toBiRow(
  fault({
    categoryCodes: ["P", "P01"],
    categoryLabels: ["P-Planning Losses", "P01-Ramp Up Losses"],
    edited: ["pending_memo", "category_codes"],
    bi: { pending_memo: "Mengganti sensor" },
    biChanged: ["pending_memo"],
    editedBy: "Admin Satu",
  })
);
expectEqual("kode kategori sistem", edited.categoryCodes, ["P", "P01"]);
expectEqual("label kategori sistem", edited.categoryLabels, [
  "P-Planning Losses",
  "P01-Ramp Up Losses",
]);
expectEqual("field diedit", edited.edited, ["pending_memo", "category_codes"]);
expectEqual("nilai asli BI", edited.biValues, {
  pending_memo: "Mengganti sensor",
});
expectEqual("BI berubah", edited.biChanged, ["pending_memo"]);
expectEqual(
  "tanpa edit: kategori sistem kosong",
  [row.categoryCodes, row.categoryLabels, row.edited],
  [null, null, []]
);
expectEqual(
  "label jatuh ke kode kalau tidak ada",
  toBiRow(fault({ categoryCodes: ["P"], categoryLabels: null })).categoryLabels,
  ["P"]
);
expectEqual(
  "filter Code 1 cocok",
  matchesBiTable(edited, { ...NO_BI_TABLE, category: "P" }),
  true
);
expectEqual(
  "filter Code 1 tidak cocok",
  matchesBiTable(edited, { ...NO_BI_TABLE, category: "Q" }),
  false
);
expectEqual(
  "filter Code 1 pada baris tanpa kategori",
  matchesBiTable(row, { ...NO_BI_TABLE, category: "P" }),
  false
);
expectEqual(
  "cari lewat label kategori",
  matchesBiTable(edited, { ...NO_BI_TABLE, search: "ramp up" }),
  true
);
expectEqual(
  "deskripsi dan pertanyaan mentah",
  [row.describe, row.question],
  ["Mesin multipoint NG", "Nilai ALL press tidak stabil"]
);
