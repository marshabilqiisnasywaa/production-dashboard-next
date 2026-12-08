import type { Cell, CellObject, Row } from "write-excel-file/universal";
import type {
  PapercardRow,
  SqdipTableRow,
  StandupRow,
} from "./useScorecardData";

type Translate = (value: string, values?: Record<string, unknown>) => string;

export type ScorecardSheet = {
  sheet: string;
  data: Row[];
  columns: { width: number }[];
  stickyRowsCount: number;
};

const SQDIP_NAMES = [
  "Safety",
  "Quality",
  "Delivery",
  "Inventory",
  "Productivity",
];
const DAY_MS = 24 * 60 * 60 * 1000;

export const head = (value: string, span: Partial<CellObject> = {}): CellObject => ({
  value,
  fontWeight: "bold",
  textColor: "#FFFFFF",
  backgroundColor: "#007A3F",
  align: "center",
  alignVertical: "center",
  ...span,
});

export const excelDate = (iso: string): Cell => ({
  value: Date.parse(`${iso}T00:00:00Z`) / DAY_MS + 25569,
  format: "dd-mmm-yyyy",
});

export const num = (value: number | null, format = "0.00"): Cell =>
  value === null ? null : { value, format };

function buildSheet(
  sheet: string,
  columns: (string | [string, string[]])[],
  body: Row[],
  widths: number[]
): ScorecardSheet {
  const top: Row = [];
  const sub: Row = [];
  for (const column of columns) {
    if (typeof column === "string") {
      top.push(head(column, { rowSpan: 2 }));
      sub.push(null);
    } else {
      const [group, children] = column;
      top.push(
        head(group, { columnSpan: children.length }),
        ...children.slice(1).map(() => null)
      );
      sub.push(...children.map((child) => head(child)));
    }
  }
  return {
    sheet,
    data: [top, sub, ...body],
    columns: widths.map((width) => ({ width })),
    stickyRowsCount: 2,
  };
}

export function papercardSheet(
  rows: PapercardRow[],
  t: Translate
): ScorecardSheet {
  return buildSheet(
    "Papercard",
    [
      t("Tanggal"),
      t("Line"),
      t("Nama Leader"),
      [
        t("Status pengisian"),
        ["Leader", "ME", "PE", "IPQC"].map((role) => t(role)),
      ],
      t("Rate"),
      t("Tepat waktu"),
      t("Terdaftar"),
      t("Close loop"),
      t("Total harian"),
      t("Final"),
      t("Sumber"),
    ],
    rows.map((row) => [
      excelDate(row.date),
      row.line,
      row.leader,
      ...row.statuses.map((status) => (status === "-" ? null : t(status))),
      num(row.rate === null ? null : row.rate / 100, "0%"),
      num(row.onTime),
      num(row.registered),
      num(row.closed),
      num(row.total),
      t(row.final ? "Ya" : "Belum"),
      t(row.source === "excel" ? "Histori Excel" : "Sistem"),
    ]),
    [14, 14, 28, 14, 14, 14, 14, 9, 13, 12, 12, 13, 9, 14]
  );
}

function meetingCells(row: StandupRow, number: number, t: Translate): Row {
  const meeting = row.meetings.find((item) => item.number === number);
  if (!meeting && row.source === "excel") {
    const session = (row.historicalStatuses ?? []).filter(
      (item) => item.session === number
    );
    if (!session.length)
      return [t("Attendance Excel tidak tersedia"), null, null];
    const ok = session.filter((item) => item.status === "OK").length;
    const summary = session.every((item) => item.status === null)
      ? t("Status belum diketahui")
      : t("{{v0}}/{{v1}} role OK", { v0: ok, v1: session.length });
    const roles = session
      .map((item) => `${item.role}: ${t(item.status ?? "Tidak diketahui")}`)
      .join(", ");
    return [`${summary} (${roles})`, null, null];
  }
  if (!meeting || !meeting.held) return [t("Tidak ada"), null, null];
  return [t(meeting.complete ? "OK" : "NG"), meeting.present, meeting.required];
}

function standupNote(row: StandupRow, t: Translate): string | null {
  if (!row.scoreNote) return null;
  const source = row.sourceScores?.length
    ? ` ${t("Nilai sumber Excel")}: ${row.sourceScores.join(" + ")}`
    : "";
  return `${t(row.scoreNote)}${source}`;
}

export function standupSheet(rows: StandupRow[], t: Translate): ScorecardSheet {
  const meetingHead = [t("Status"), t("Hadir"), t("Wajib")];
  return buildSheet(
    "Standup Meeting",
    [
      t("Tanggal"),
      t("Line"),
      t("Nama Leader"),
      [t("Meeting 1"), meetingHead],
      [t("Meeting 2"), meetingHead],
      t("Presensi"),
      t("Isi rapat"),
      t("Close loop"),
      t("Total harian"),
      t("Catatan"),
      t("Final"),
      t("Sumber"),
    ],
    rows.map((row) => [
      excelDate(row.date),
      row.line,
      row.leader,
      ...meetingCells(row, 1, t),
      ...meetingCells(row, 2, t),
      num(row.attendance),
      num(row.content),
      num(row.closeLoop),
      num(row.total),
      standupNote(row, t),
      t(row.final ? "Ya" : "Belum"),
      t(row.source === "excel" ? "Histori Excel" : "Sistem"),
    ]),
    [14, 14, 28, 16, 9, 9, 16, 9, 9, 12, 12, 12, 13, 40, 9, 14]
  );
}

export function sqdipSheet(
  rows: SqdipTableRow[],
  percent: boolean[],
  t: Translate
): ScorecardSheet {
  const average = (value: (row: SqdipTableRow) => number) =>
    rows.reduce((sum, row) => sum + value(row), 0) / rows.length;
  const body: Row[] = rows.map((row) => [
    excelDate(row.date),
    row.line,
    row.leader,
    ...SQDIP_NAMES.flatMap((_, index) => {
      const { actual, points } = row.cells[index];
      return [percent[index] ? num(actual, "0.00%") : actual, points];
    }),
    row.sum,
  ]);
  if (rows.length) {
    body.push([
      { value: t("Rata-rata"), fontWeight: "bold", columnSpan: 3 },
      null,
      null,
      ...SQDIP_NAMES.flatMap((_, index) => [
        null,
        num(
          average((row) => row.cells[index].points),
          "0.0"
        ),
      ]),
      num(
        average((row) => row.sum),
        "0.0"
      ),
    ]);
  }
  return buildSheet(
    "SQDIP",
    [
      t("Tanggal"),
      t("Line"),
      t("Nama Leader"),
      ...SQDIP_NAMES.map((name): [string, string[]] => [
        t(name),
        [t("Aktual"), t("Poin")],
      ]),
      t("Total"),
    ],
    body,
    [14, 14, 28, 11, 8, 11, 8, 11, 8, 11, 8, 11, 8, 10]
  );
}

export function addHeading(
  sheet: ScorecardSheet,
  heading: string[]
): ScorecardSheet {
  const width = sheet.columns.length;
  const rows: Row[] = heading.map((value, index) => [
    {
      value,
      columnSpan: width,
      fontWeight: index === 0 ? ("bold" as const) : undefined,
    },
    ...Array<null>(width - 1).fill(null),
  ]);
  return {
    ...sheet,
    data: [...rows, [], ...sheet.data],
    stickyRowsCount: sheet.stickyRowsCount + rows.length + 1,
  };
}

export async function downloadScorecard(
  sheets: ScorecardSheet[],
  fileName: string
) {
  const { default: writeExcelFile } = await import(
    "write-excel-file/universal"
  );
  const blob = await writeExcelFile(sheets, {
    fontFamily: "Calibri",
    fontSize: 11,
  }).toBlob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
