import type {
  DmPublicAbnormalCategory,
  DmPublicMeetingProblem,
  DmPublicPapercardProblem,
} from "../api";
import { departmentLabel } from "../departments";
import { getStatus } from "../leader/problems/utils";
import {
  meetingCategoryPath,
  meetingLabelsAtLevel,
  papercardCategory,
} from "./useMasalahData";

export type ProblemStatus = "unsolved" | "escalated" | "solved";

export type MeetingFilter = { code1: string; subKey: string | null } | null;

export const NO_PAPER_TABLE = {
  search: "",
  line: "",
  category: "",
  department: "",
};

export const NO_MEETING_TABLE = {
  search: "",
  line: "",
  category: "",
  status: "",
  due: "",
};

export type PaperTableFilter = typeof NO_PAPER_TABLE;

export type MeetingTableFilter = typeof NO_MEETING_TABLE;

export const splitLines = (lineCode: string | null) =>
  (lineCode ?? "")
    .split(",")
    .map((code) => code.trim())
    .filter(Boolean);

const includesQuery = (
  search: string,
  values: (string | null | undefined)[]
) => {
  const query = search.trim().toLowerCase();
  return !query || values.some((value) => value?.toLowerCase().includes(query));
};

const newestFirst = <T extends { date: string; lineCode: string | null }>(
  rows: T[]
) =>
  [...rows].sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      (a.lineCode ?? "").localeCompare(b.lineCode ?? "")
  );

export function toPaperRows(
  items: DmPublicPapercardProblem[],
  filter: string | null,
  label: (name: string) => string
) {
  const rows = newestFirst(
    items.map((item) => {
      const mapped = papercardCategory(item.category);
      return {
        ...item,
        mappedCategory: mapped,
        displayCategory: mapped ? label(mapped) : item.category,
      };
    })
  );
  return filter ? rows.filter((row) => row.mappedCategory === filter) : rows;
}

export function toMeetingRows(
  items: DmPublicMeetingProblem[],
  catalog: DmPublicAbnormalCategory[],
  filter: MeetingFilter,
  now: Date
) {
  const rows = newestFirst(
    items.map((item) => ({
      ...item,
      categoryPath: meetingCategoryPath(item, catalog),
      status: getStatus(
        item.status === "resolved",
        item.dueDate ?? "",
        now
      ) as ProblemStatus,
    }))
  );
  if (!filter) return rows;
  return rows.filter((row) => {
    if (!meetingLabelsAtLevel(row, 1, catalog).includes(filter.code1))
      return false;
    if (!filter.subKey) return true;
    const subParts = row.categoryPath.isPath
      ? row.categoryPath.parts.slice(1)
      : [];
    const rowSubKey = (
      subParts.length > 0 ? subParts : ["Lainnya / tanpa sub-kode"]
    ).join(" › ");
    return rowSubKey === filter.subKey;
  });
}

export function matchesPaperTable(
  row: ReturnType<typeof toPaperRows>[number],
  { search, line, category, department }: PaperTableFilter
) {
  return (
    (!line || splitLines(row.lineCode).includes(line)) &&
    (!category || (row.mappedCategory ?? row.category) === category) &&
    (!department || row.department === department) &&
    includesQuery(search, [
      row.title,
      row.cause,
      row.solution,
      row.category,
      row.displayCategory,
      row.lineCode,
      row.date,
      row.department,
      row.department ? departmentLabel(row.department) : null,
    ])
  );
}

export function matchesMeetingTable(
  row: ReturnType<typeof toMeetingRows>[number],
  { search, line, category, status, due }: MeetingTableFilter
) {
  return (
    (!status || row.status === status) &&
    (!line || splitLines(row.lineCode).includes(line)) &&
    (!category || row.categoryPath.parts.includes(category)) &&
    (!due || (due === "overdue") === (row.status === "escalated")) &&
    includesQuery(search, [
      row.problem,
      row.cause,
      row.solution,
      row.lineCode,
      row.sessionLabel,
      row.date,
      ...(row.picNames ?? []),
      ...row.categoryPath.parts,
    ])
  );
}
