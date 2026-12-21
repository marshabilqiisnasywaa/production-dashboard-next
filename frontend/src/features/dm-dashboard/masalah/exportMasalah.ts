import type { Row } from "write-excel-file/universal";
import { departmentLabel } from "../departments";
import { formatIncidentTimeSubtext } from "../leader/problems/categoryText";
import { toLocalInputValue } from "../leader/problems/utils";
import {
  excelDate,
  head,
  type ScorecardSheet,
} from "../scorecard/exportScorecard";
import type {
  MeetingTableFilter,
  PaperTableFilter,
  ProblemStatus,
  toMeetingRows,
  toPaperRows,
} from "./detailRows";
import { PAPERCARD_CATEGORIES } from "./useMasalahData";

type Translate = (value: string) => string;

const STATUS_TEXT: Record<ProblemStatus, string> = {
  unsolved: "Belum selesai",
  escalated: "Eskalasi SPV",
  solved: "Selesai",
};

const longText = (value: string | null) =>
  value ? { value, wrap: true } : null;

const localDateTime = (value: string | null | undefined) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? toLocalInputValue(date).replace("T", " ")
    : null;
};

const labelled = (entries: [string, string][], t: Translate) =>
  entries
    .filter(([, value]) => value)
    .map(([label, value]) => `${t(label)}: ${value}`);

export function describePaperTable(
  { search, line, category, department }: PaperTableFilter,
  label: (name: string) => string,
  t: Translate
) {
  return labelled(
    [
      ["Pencarian", search.trim()],
      ["Line", line],
      [
        "Kategori",
        PAPERCARD_CATEGORIES.includes(category) ? label(category) : category,
      ],
      ["Departemen", department ? t(departmentLabel(department)) : ""],
    ],
    t
  );
}

export function describeMeetingTable(
  { search, line, category, status, due }: MeetingTableFilter,
  t: Translate
) {
  return labelled(
    [
      ["Pencarian", search.trim()],
      ["Status", status ? t(STATUS_TEXT[status as ProblemStatus]) : ""],
      ["Line", line],
      ["Kategori", category],
      [
        "Tenggat",
        due ? t(due === "overdue" ? "Terlambat" : "Belum terlambat") : "",
      ],
    ],
    t
  );
}

function buildSheet(
  name: string,
  columns: [string, number][],
  rows: Row[],
  t: Translate
): ScorecardSheet {
  return {
    sheet: t(name),
    data: [columns.map(([label]) => head(t(label))), ...rows],
    columns: columns.map(([, width]) => ({ width })),
    stickyRowsCount: 1,
  };
}

export function paperSheet(
  rows: ReturnType<typeof toPaperRows>,
  t: Translate
): ScorecardSheet {
  return buildSheet(
    "Masalah Papercard",
    [
      ["Tanggal", 14],
      ["Line", 16],
      ["Departemen", 16],
      ["Kategori (5M+1E)", 24],
      ["Masalah", 50],
      ["Penyebab", 40],
      ["Solusi", 40],
    ],
    rows.map((row) => [
      excelDate(row.date),
      row.lineCode,
      row.department ? departmentLabel(row.department) : null,
      row.displayCategory,
      longText(row.title),
      longText(row.cause),
      longText(row.solution),
    ]),
    t
  );
}

export function meetingSheet(
  rows: ReturnType<typeof toMeetingRows>,
  t: Translate
): ScorecardSheet {
  return buildSheet(
    "Masalah DM",
    [
      ["Tanggal", 14],
      ["Waktu kejadian", 18],
      ["Input By", 24],
      ["Line", 16],
      ["Code 1", 24],
      ["Code 2", 24],
      ["Code 3", 24],
      ["Masalah", 50],
      ["Penyebab", 40],
      ["Solusi", 40],
      ["PIC", 24],
      ["Due date", 18],
      ["Waktu selesai", 18],
      ["Lama (jam)", 12],
      ["Status", 16],
    ],
    rows.map((row) => {
      const { isPath, parts } = row.categoryPath;
      const [code1, code2, code3] = isPath ? parts : [parts.join(", ")];
      return [
        excelDate(row.date),
        formatIncidentTimeSubtext(row.occurredAt, row.respondedAt),
        row.sessionLabel,
        row.lineCode,
        code1 || null,
        code2 || null,
        code3 || null,
        longText(row.problem),
        longText(row.cause ?? null),
        longText(row.solution),
        row.picNames?.join(", ") || null,
        row.dueDate?.replace("T", " ") ?? null,
        row.status === "solved" ? localDateTime(row.resolvedAt) : null,
        row.status === "solved" && row.durationMinutes != null
          ? { value: Math.round((row.durationMinutes / 60) * 100) / 100, type: Number }
          : null,
        t(STATUS_TEXT[row.status]),
      ];
    }),
    t
  );
}
