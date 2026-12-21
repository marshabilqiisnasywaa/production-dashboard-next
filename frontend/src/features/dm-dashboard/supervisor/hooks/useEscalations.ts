"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { meetingApi, type DmMyProblem, type DmProblemResolution } from "../../api";
import { useNow } from "../../leader/hooks/useNow";
import type { ProblemRow } from "../../leader/problems/types";
import { getStatus, problemDetailFields, sortRows } from "../../leader/problems/utils";

export function useEscalations(): {
  rows: ProblemRow[];
  allRows: ProblemRow[];
  count: number;
  ready: boolean;
  error: string | null;
  loading: boolean;
  toggleSolved: (id: string, currentlySolved: boolean) => Promise<void>;
  resolve: (id: string, resolution: DmProblemResolution) => Promise<void>;
  saveSolution: (id: string, solution: string) => Promise<void>;
  refresh: () => Promise<void>;
} {
  const now = useNow(60_000); // Evaluasi ulang keterlambatan waktu setiap menit
  const [items, setItems] = useState<DmMyProblem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load seluruh masalah (semua status), lalu dibatasi ke milik bawahan di sisi klien
  const fetchEscalations = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const list = await meetingApi.problems();
      setItems(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat eskalasi masalah.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEscalations();
  }, [fetchEscalations]);

  const subordinateItems = useMemo<DmMyProblem[]>(() => items ?? [], [items]);

  // Filter: HANYA masalah yang belum selesai DAN sudah melewati tenggat waktu (Overdue)
  const rows = useMemo<ProblemRow[]>(() => {
    if (!now) return [];

    const escalatedOnly: ProblemRow[] = [];

    for (const p of subordinateItems) {
      if (p.status === "resolved") continue; // Abaikan yang sudah selesai

      const due = p.dueDate ?? "";
      const dueTime = due ? new Date(due).getTime() : 0;
      const isOverdue = dueTime > 0 && dueTime < now.getTime();

      // JIKA BELUM MELEWATI DUE DATE, JANGAN MUNCUL KE SUPERVISOR
      if (!isOverdue) continue;

      escalatedOnly.push({
        id: String(p.id),
        canEdit: p.canEdit ?? false,
        date: p.date,
        sessionLabel: p.sessionLabel ?? "-",
        line: p.lineCode ?? "-",
        lineCodes: p.lineCodes,
        pics: p.pics,
        problem: p.problem,
        ...problemDetailFields(p),
        picName: p.picName ?? "-",
        picDept: p.picDept ?? null,
        due,
        status: "escalated",
        overdueMs: now.getTime() - dueTime,
        sample: false,
      });
    }

    return sortRows(escalatedOnly);
  }, [now, subordinateItems]);

  // Semua status: belum selesai, melewati due, maupun yang sudah selesai
  const allRows = useMemo<ProblemRow[]>(() => {
    if (!now) return [];

    const mapped = subordinateItems.map((p): ProblemRow => {
      const due = p.dueDate ?? "";
      const dueTime = due ? new Date(due).getTime() : 0;
      const solved = p.status === "resolved";
      const isOverdue = !solved && dueTime > 0 && dueTime < now.getTime();

      return {
        id: String(p.id),
        canEdit: p.canEdit ?? false,
        date: p.date,
        sessionLabel: p.sessionLabel ?? "-",
        line: p.lineCode ?? "-",
        lineCodes: p.lineCodes,
        pics: p.pics,
        problem: p.problem,
        ...problemDetailFields(p),
        picName: p.picName ?? "-",
        picDept: p.picDept ?? null,
        due,
        status: getStatus(solved, due, now),
        overdueMs: isOverdue ? now.getTime() - dueTime : 0,
        sample: false,
      };
    });

    return sortRows(mapped);
  }, [now, subordinateItems]);

  // Toggle checklist jika Supervisor menyelesaikan/menutup eskalasi
  const toggleSolved = useCallback(
    async (id: string, currentlySolved: boolean) => {
      const nextStatus = currentlySolved ? "open" : "resolved";
      const prevStatus = currentlySolved ? "resolved" : "open";

      setItems((prev) =>
        prev
          ? prev.map((p) =>
              String(p.id) === id ? { ...p, status: nextStatus } : p
            )
          : prev
      );

      try {
        await meetingApi.setProblemStatus(Number(id), nextStatus);
      } catch (err) {
        setItems((prev) =>
          prev
            ? prev.map((p) =>
                String(p.id) === id ? { ...p, status: prevStatus } : p
              )
            : prev
        );
        throw err;
      }
    },
    []
  );

  const resolve = useCallback(async (id: string, resolution: DmProblemResolution) => {
    const updated = await meetingApi.setProblemStatus(Number(id), "resolved", resolution);
    setItems((prev) => prev ? prev.map((problem) => String(problem.id) === id ? { ...problem, ...updated, canEdit: problem.canEdit, picDept: problem.picDept ?? updated.picDept } : problem) : prev);
  }, []);

  const saveSolution = useCallback(async (id: string, solution: string) => {
    const updated = await meetingApi.setProblemSolution(Number(id), solution);
    setItems((prev) =>
      prev ? prev.map((p) => (String(p.id) === id ? { ...updated, canEdit: p.canEdit } : p)) : prev
    );
  }, []);

  return {
    rows,
    allRows,
    count: rows.length,
    error,
    loading,
    ready: !loading && now !== null && items !== null,
    toggleSolved,
    resolve,
    saveSolution,
    refresh: fetchEscalations,
  };
}
