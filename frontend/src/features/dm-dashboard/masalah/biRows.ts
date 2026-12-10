import type { DmBiFault } from "../api";

export type BiRowStatus =
  | "open"
  | "inProgress"
  | "executed"
  | "solved"
  | "withdrawn"
  | "unknown";

export type BiRow = {
  key: string;
  faultCode: string;
  date: string | null;
  time: string | null;
  dtMinutes: number | null;
  responseMinutes: number | null;
  inputBy: string | null;
  line: string | null;
  categories: string[];
  problem: string | null;
  problemDetail: string | null;
  describe: string | null;
  question: string | null;
  solution: string | null;
  cause: string | null;
  pics: string[];
  status: BiRowStatus;
  statusRaw: string | null;
  assetName: string | null;
  assetCode: string | null;
  dmArea: string | null;
  workshop: string | null;
  sourceMissing: boolean;
  categoryCodes: string[] | null;
  categoryLabels: string[] | null;
  edited: string[];
  biValues: Record<string, string | null>;
  biChanged: string[];
  editedBy: string | null;
  editedAt: string | null;
};

export const NO_BI_TABLE = {
  search: "",
  line: "",
  status: "",
  dmArea: "",
  category: "",
};

export type BiTableFilter = typeof NO_BI_TABLE;

export const BI_STATUS_LABEL: Record<BiRowStatus, string> = {
  open: "Menunggu diterima",
  inProgress: "Dikerjakan",
  executed: "Menunggu verifikasi",
  solved: "Selesai",
  withdrawn: "Dibatalkan",
  unknown: "-",
};

const STATUS_BY_BI: Record<string, BiRowStatus> = {
  "Tobe Accepted": "open",
  Accepted: "inProgress",
  Executed: "executed",
  Verified: "solved",
  Withdrawn: "withdrawn",
};

const EMPLOYEE_SUFFIX = /\s*\([A-Za-z]?\d+\)\s*$/;

const text = (value: string | null | undefined) => {
  const trimmed = (value ?? "").trim();
  return trimmed === "" ? null : trimmed;
};

export const biStatusOf = (dtStatus: string | null | undefined): BiRowStatus =>
  STATUS_BY_BI[(dtStatus ?? "").trim()] ?? "unknown";

export const cleanPersonName = (value: string | null | undefined) => {
  const name = text(value)?.replace(EMPLOYEE_SUFFIX, "").trim();
  return name ? name : null;
};

export const splitPersons = (value: string | null | undefined) =>
  (value ?? "")
    .split(",")
    .map(cleanPersonName)
    .filter((name): name is string => name !== null);

export const splitBiDateTime = (value: string | null | undefined) => {
  const match = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/.exec(value ?? "");
  return { date: match ? match[1] : null, time: match ? match[2] : null };
};

export function toBiRow(item: DmBiFault): BiRow {
  const { date, time } = splitBiDateTime(item.faultDate);
  const describe = text(item.faultDescribe);
  const question = text(item.quesName);
  return {
    key: item.faultCode,
    faultCode: item.faultCode,
    date,
    time,
    dtMinutes: item.faultTime,
    responseMinutes: item.acceptTime,
    inputBy: cleanPersonName(item.rptUser),
    line: text(item.sysCode),
    categories: [text(item.reasonName), text(item.failureName)].filter(
      (value): value is string => value !== null
    ),
    problem: describe ?? question,
    problemDetail: describe ? question : null,
    describe,
    question,
    solution: text(item.pendingMemo),
    cause: text(item.solutionName),
    pics: splitPersons(item.exeUser),
    status: biStatusOf(item.dtStatus),
    statusRaw: text(item.dtStatus),
    assetName: text(item.deviceName),
    assetCode: text(item.deviceCode),
    dmArea: text(item.dmArea),
    workshop: text(item.workshop),
    sourceMissing: item.sourceMissing,
    categoryCodes: item.categoryCodes?.length ? item.categoryCodes : null,
    categoryLabels: item.categoryCodes?.length
      ? (item.categoryLabels ?? item.categoryCodes)
      : null,
    edited: item.edited ?? [],
    biValues: item.bi ?? {},
    biChanged: item.biChanged ?? [],
    editedBy: text(item.editedBy),
    editedAt: item.editedAt ?? null,
  };
}

const stamp = (row: BiRow) => `${row.date ?? ""} ${row.time ?? ""}`;

export const toBiRows = (items: DmBiFault[]) =>
  items
    .map(toBiRow)
    .sort(
      (a, b) =>
        stamp(b).localeCompare(stamp(a)) || a.faultCode.localeCompare(b.faultCode)
    );

const includesQuery = (
  search: string,
  values: (string | null | undefined)[]
) => {
  const query = search.trim().toLowerCase();
  return !query || values.some((value) => value?.toLowerCase().includes(query));
};

export function matchesBiTable(
  row: BiRow,
  { search, line, status, dmArea, category }: BiTableFilter
) {
  return (
    (!status || row.status === status) &&
    (!line || row.line === line) &&
    (!dmArea || row.dmArea === dmArea) &&
    (!category || row.categoryCodes?.[0] === category) &&
    includesQuery(search, [
      row.faultCode,
      row.problem,
      row.problemDetail,
      row.solution,
      row.cause,
      row.inputBy,
      row.line,
      row.assetName,
      row.assetCode,
      row.date,
      ...row.pics,
      ...row.categories,
      ...(row.categoryLabels ?? []),
    ])
  );
}
