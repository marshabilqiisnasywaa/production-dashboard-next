"use client";
import { useUiText } from "@/locales/useUiText";
import {
  BI_STATUS_LABEL,
  NO_BI_TABLE,
  type BiRow,
  type BiRowStatus,
  type BiTableFilter,
} from "./biRows";

const STATUS_ORDER: BiRowStatus[] = [
  "open",
  "inProgress",
  "executed",
  "solved",
  "withdrawn",
];

const unique = (values: (string | null)[], selected: string) =>
  [...new Set([...values, selected])]
    .filter((value): value is string => Boolean(value))
    .sort();

export default function MasalahBiToolbar({
  rows,
  value,
  onChange,
}: {
  rows: BiRow[];
  value: BiTableFilter;
  onChange: (value: BiTableFilter) => void;
}) {
  const { text: uiText } = useUiText();
  const set = (patch: Partial<BiTableFilter>) => onChange({ ...value, ...patch });
  const count = (status: BiRowStatus) =>
    rows.filter((row) => row.status === status).length;
  const categoryOptions = [
    ...new Map(
      rows.flatMap((row) =>
        row.categoryCodes ? [[row.categoryCodes[0], row.categoryLabels?.[0] ?? row.categoryCodes[0]] as [string, string]] : []
      )
    ),
  ].sort(([a], [b]) => a.localeCompare(b));
  const active = Object.values(value).some(Boolean);

  return (
    <div className="msl-toolbar">
      <input
        type="search"
        aria-label={uiText("Cari masalah BI")}
        placeholder={uiText("Cari tiket, masalah, PIC, line, atau aset...")}
        value={value.search}
        onChange={(event) => set({ search: event.target.value })}
      />
      <select
        aria-label={uiText("Filter status")}
        value={value.status}
        onChange={(event) => set({ status: event.target.value })}
      >
        <option value="">
          {uiText("Semua status")} ({rows.length})
        </option>
        {STATUS_ORDER.map((status) => (
          <option key={status} value={status}>
            {uiText(BI_STATUS_LABEL[status])} ({count(status)})
          </option>
        ))}
      </select>
      <select
        aria-label={uiText("Filter line")}
        value={value.line}
        onChange={(event) => set({ line: event.target.value })}
      >
        <option value="">{uiText("Semua line")}</option>
        {unique(
          rows.map((row) => row.line),
          value.line
        ).map((line) => (
          <option key={line} value={line}>
            {line}
          </option>
        ))}
      </select>
      <select
        aria-label={uiText("Filter area DM")}
        value={value.dmArea}
        onChange={(event) => set({ dmArea: event.target.value })}
      >
        <option value="">{uiText("Semua area DM")}</option>
        {unique(
          rows.map((row) => row.dmArea),
          value.dmArea
        ).map((area) => (
          <option key={area} value={area}>
            {area}
          </option>
        ))}
      </select>
      <select
        aria-label={uiText("Filter kategori masalah")}
        value={value.category}
        onChange={(event) => set({ category: event.target.value })}
      >
        <option value="">{uiText("Semua kategori")}</option>
        {categoryOptions.map(([code, label]) => (
          <option key={code} value={code}>
            {label}
          </option>
        ))}
      </select>
      {active && (
        <button
          type="button"
          className="msl-toolbar-reset"
          onClick={() => onChange(NO_BI_TABLE)}
        >
          {uiText("Reset")}
        </button>
      )}
    </div>
  );
}
