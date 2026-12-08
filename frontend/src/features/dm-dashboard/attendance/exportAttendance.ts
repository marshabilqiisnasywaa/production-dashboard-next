import type { Cell } from "write-excel-file/universal";
import {
  excelDate,
  head,
  num,
  type ScorecardSheet,
} from "../scorecard/exportScorecard";
import type { AttendanceRecord } from "./useAttendanceData";

type Translate = (value: string) => string;

const COLUMNS: [string, number][] = [
  ["Tanggal", 14],
  ["Sesi", 9],
  ["Mulai Aktual", 14],
  ["Selesai Aktual", 15],
  ["Durasi Meeting (menit)", 22],
  ["Nama", 30],
  ["Peran", 24],
  ["Level", 15],
  ["Waktu presensi", 16],
  ["Selisih (menit)", 15],
  ["Status", 14],
  ["Diwakilkan oleh", 24],
];

const excelTime = (value: string | null): Cell => {
  if (!value) return null;
  const [hours, minutes] = value.split(":").map(Number);
  return { value: (hours * 60 + minutes) / 1440, format: "hh:mm" };
};

export function attendanceSheet(
  records: AttendanceRecord[],
  t: Translate
): ScorecardSheet {
  return {
    sheet: t("Detail Presensi"),
    data: [
      COLUMNS.map(([label]) => head(t(label))),
      ...records.map((record) => [
        excelDate(record.date),
        record.session.replace("Sesi ", ""),
        excelTime(record.actualStartTime),
        excelTime(record.actualEndTime),
        record.meetingDurationMinutes,
        record.name,
        record.role === "—" ? null : record.role,
        record.level,
        excelTime(record.attendanceTime),
        num(record.difference, "+0;-0;0"),
        t(record.status),
        record.representative ?? null,
      ]),
    ],
    columns: COLUMNS.map(([, width]) => ({ width })),
    stickyRowsCount: 1,
  };
}
