"use client";
import { useSyncExternalStore } from "react";
import { buildSeedEntries, type AssemblyKpi, type DailyEntry } from "@/features/pic-assembly/assemblyDailyData";

let entries: DailyEntry[] = buildSeedEntries();

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAssemblyDaily(): DailyEntry[] {
  return entries;
}

export function useAssemblyDaily(): DailyEntry[] {
  return useSyncExternalStore(subscribe, getAssemblyDaily, getAssemblyDaily);
}

export function upsertDaily(kpi: AssemblyKpi, date: string, values: { plan: number; actual: number }): void {
  const index = entries.findIndex((entry) => entry.kpi === kpi && entry.date === date);
  if (index >= 0) {
    entries = entries.map((entry, entryIndex) =>
      entryIndex === index ? { ...entry, plan: values.plan, actual: values.actual } : entry,
    );
  } else {
    entries = [...entries, { kpi, date, plan: values.plan, actual: values.actual, lines: [] }].sort((a, b) =>
      a.date.localeCompare(b.date),
    );
  }
  emit();
}

export function importDaily(kpi: AssemblyKpi, rows: { date: string; plan: number; actual: number }[]): void {
  for (const row of rows) upsertDaily(kpi, row.date, { plan: row.plan, actual: row.actual });
}
