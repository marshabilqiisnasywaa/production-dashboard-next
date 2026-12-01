"use client";
import { useMemo } from "react";
import type { PicRepairRecord } from "@/features/pic-repair/RepairPicContext";
import {
  diffOf,
  needsNote,
  rateOf,
  type AssemblyKpi,
  type DailyEntry,
} from "@/features/pic-assembly/assemblyDailyData";

type AssemblyDailyTableProps = {
  kpi: AssemblyKpi;
  month: Date;
  entries: DailyEntry[];
  records: PicRepairRecord[];
  threshold: number;
  onSelectDay: (date: string) => void;
  selectedDay: string | null;
  onCatatAbnormality: (date: string) => void;
  onEdit: (date: string) => void;
};

function isoFor(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatNumber(value: number | null): string {
  return value === null ? "—" : value.toLocaleString("en-US");
}

function formatRate(value: number | null): string {
  return value === null ? "—" : `${value.toFixed(2)}%`;
}

function formatDiff(value: number | null): string {
  if (value === null) return "—";
  const rounded = Math.round(value);
  return `${rounded > 0 ? "+" : ""}${rounded.toLocaleString("en-US")}`;
}

function stripTag(problem: string): string {
  return problem.replace(/^\[[^\]]*\]\s*/, "");
}

export default function AssemblyDailyTable({
  kpi,
  month,
  entries,
  records,
  threshold,
  onSelectDay,
  selectedDay,
  onCatatAbnormality,
  onEdit,
}: AssemblyDailyTableProps) {
  const entryMap = useMemo(() => {
    const map = new Map<string, DailyEntry>();
    for (const entry of entries) {
      if (entry.kpi === kpi) map.set(entry.date, entry);
    }
    return map;
  }, [entries, kpi]);

  const dates = useMemo(() => {
    const year = month.getFullYear();
    const monthIndex = month.getMonth();
    const total = new Date(year, monthIndex + 1, 0).getDate();
    return Array.from({ length: total }, (_, index) => new Date(year, monthIndex, index + 1));
  }, [month]);

  return (
    <div className="repair-table-scroll">
      <table className="repair-data-table pic-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Plan</th>
            <th>Hasil</th>
            <th>Rate Pencapaian</th>
            <th>Selisih</th>
            <th>Deskripsi Abnormal</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {dates.map((date) => {
            const iso = isoFor(date);
            const entry = entryMap.get(iso);
            const weekday = date.getDay();
            const offDay = !entry && (weekday === 0 || weekday === 6);
            const rate = entry ? rateOf(entry.plan, entry.actual) : null;
            const diff = entry ? diffOf(entry.plan, entry.actual) : null;
            const good = rate !== null && rate >= threshold;
            const linked = records.find((record) => record.problem.startsWith(`[${iso}]`));
            const showNoteButton = Boolean(entry && needsNote(entry) && !linked);
            const hasLines = Boolean(entry && entry.lines.length > 0);
            const selected = selectedDay === iso;
            const rowStyle = {
              background: selected
                ? "rgba(var(--accent-rgb), 0.08)"
                : offDay
                  ? "rgba(250, 204, 21, 0.18)"
                  : undefined,
              cursor: hasLines ? "pointer" : undefined,
              boxShadow: selected ? "inset 3px 0 0 var(--accent-1)" : undefined,
            };

            return (
              <tr key={iso} style={rowStyle} onClick={hasLines ? () => onSelectDay(iso) : undefined}>
                <td>{formatDate(iso)}</td>
                <td>{formatNumber(entry?.plan ?? null)}</td>
                <td>{formatNumber(entry?.actual ?? null)}</td>
                <td>
                  {rate === null ? (
                    "—"
                  ) : (
                    <span className={`repair-status ${good ? "good" : "bad"}`}>{formatRate(rate)}</span>
                  )}
                </td>
                <td>{formatDiff(diff)}</td>
                <td>
                  {linked ? (
                    <span className="flex flex-wrap items-center gap-2">
                      <span>{stripTag(linked.problem)}</span>
                      <span className={`repair-status ${linked.status === "Resolved" ? "good" : "bad"}`}>{linked.status}</span>
                    </span>
                  ) : offDay ? (
                    "Off day"
                  ) : showNoteButton ? (
                    <button
                      type="button"
                      className="repair-outline pic-mini"
                      onClick={(event) => {
                        event.stopPropagation();
                        onCatatAbnormality(iso);
                      }}
                    >
                      Catat Abnormality
                    </button>
                  ) : (
                    "—"
                  )}
                </td>
                <td>
                  <button
                    type="button"
                    className="repair-outline pic-mini"
                    onClick={(event) => {
                      event.stopPropagation();
                      onEdit(iso);
                    }}
                  >
                    Edit
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
