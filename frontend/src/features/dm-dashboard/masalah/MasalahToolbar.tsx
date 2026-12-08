"use client";
import { useUiText } from "@/locales/useUiText";
import { departmentLabel } from "../departments";
import {
  NO_MEETING_TABLE,
  NO_PAPER_TABLE,
  splitLines,
  type MeetingTableFilter,
  type PaperTableFilter,
  type ProblemStatus,
  type toMeetingRows,
  type toPaperRows,
} from "./detailRows";

type Option = [value: string, text: string];

type Select = {
  label: string;
  all: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
};

const STATUSES: [ProblemStatus, string][] = [
  ["unsolved", "Belum selesai"],
  ["escalated", "Eskalasi SPV"],
  ["solved", "Selesai"],
];

const unique = (values: string[], selected: string) =>
  [...new Set([...values, selected])].filter(Boolean).sort();

export default function MasalahToolbar({
  tab,
  paperRows,
  paperValue,
  onPaperChange,
  meetingRows,
  meetingValue,
  onMeetingChange,
}: {
  tab: "papercard" | "meeting";
  paperRows: ReturnType<typeof toPaperRows>;
  paperValue: PaperTableFilter;
  onPaperChange: (value: PaperTableFilter) => void;
  meetingRows: ReturnType<typeof toMeetingRows>;
  meetingValue: MeetingTableFilter;
  onMeetingChange: (value: MeetingTableFilter) => void;
}) {
  const { text: uiText } = useUiText();
  const paper = tab === "papercard";
  const value = paper ? paperValue : meetingValue;
  const lines = unique(
    (paper ? paperRows : meetingRows).flatMap((row) =>
      splitLines(row.lineCode)
    ),
    value.line
  ).map((line): Option => [line, line]);

  let selects: Select[];
  if (paper) {
    const set = (patch: Partial<PaperTableFilter>) =>
      onPaperChange({ ...paperValue, ...patch });
    const names = new Map(
      paperRows.map((row) => [
        row.mappedCategory ?? row.category,
        row.displayCategory,
      ])
    );
    selects = [
      {
        label: "Filter line papercard",
        all: uiText("Semua line"),
        value: paperValue.line,
        options: lines,
        onChange: (line) => set({ line }),
      },
      {
        label: "Filter kategori masalah",
        all: uiText("Semua kategori"),
        value: paperValue.category,
        options: unique([...names.keys()], paperValue.category).map(
          (key): Option => [key, names.get(key) ?? key]
        ),
        onChange: (category) => set({ category }),
      },
      {
        label: "Filter departemen papercard",
        all: uiText("Semua departemen"),
        value: paperValue.department,
        options: unique(
          paperRows.map((row) => row.department ?? ""),
          paperValue.department
        ).map((key): Option => [key, uiText(departmentLabel(key))]),
        onChange: (department) => set({ department }),
      },
    ];
  } else {
    const set = (patch: Partial<MeetingTableFilter>) =>
      onMeetingChange({ ...meetingValue, ...patch });
    const count = (status: ProblemStatus) =>
      meetingRows.filter((row) => row.status === status).length;
    selects = [
      {
        label: "Filter status",
        all: `${uiText("Semua status")} (${meetingRows.length})`,
        value: meetingValue.status,
        options: STATUSES.map(
          ([key, text]): Option => [key, `${uiText(text)} (${count(key)})`]
        ),
        onChange: (status) => set({ status }),
      },
      {
        label: "Filter line",
        all: uiText("Semua line"),
        value: meetingValue.line,
        options: lines,
        onChange: (line) => set({ line }),
      },
      {
        label: "Filter kategori masalah",
        all: uiText("Semua kategori"),
        value: meetingValue.category,
        options: unique(
          meetingRows.flatMap((row) => row.categoryPath.parts),
          meetingValue.category
        ).map((key): Option => [key, key]),
        onChange: (category) => set({ category }),
      },
      {
        label: "Filter tenggat",
        all: uiText("Semua tenggat"),
        value: meetingValue.due,
        options: [
          ["overdue", uiText("Terlambat")],
          ["not-overdue", uiText("Belum terlambat")],
        ],
        onChange: (due) => set({ due }),
      },
    ];
  }

  const active = Object.values(value).some(Boolean);

  return (
    <div className="msl-toolbar">
      <input
        type="search"
        aria-label={uiText(paper ? "Cari masalah papercard" : "Cari masalah")}
        placeholder={uiText(
          paper
            ? "Cari kategori, masalah, penyebab, atau solusi..."
            : "Cari masalah, PIC, line, atau sesi..."
        )}
        value={value.search}
        onChange={(event) =>
          paper
            ? onPaperChange({ ...paperValue, search: event.target.value })
            : onMeetingChange({ ...meetingValue, search: event.target.value })
        }
      />
      {selects.map((select) => (
        <select
          key={`${tab}-${select.label}`}
          aria-label={uiText(select.label)}
          value={select.value}
          onChange={(event) => select.onChange(event.target.value)}
        >
          <option value="">{select.all}</option>
          {select.options.map(([key, text]) => (
            <option key={key} value={key}>
              {text}
            </option>
          ))}
        </select>
      ))}
      {active && (
        <button
          type="button"
          className="msl-toolbar-reset"
          onClick={() =>
            paper
              ? onPaperChange(NO_PAPER_TABLE)
              : onMeetingChange(NO_MEETING_TABLE)
          }
        >
          {uiText("Reset")}
        </button>
      )}
    </div>
  );
}
