"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { meetingApi, type DmMyProblem, type DmProblemResolution } from "../../api";
import { useNow } from "../../leader/hooks/useNow";
import type { ProblemRow } from "../../leader/problems/types";
import { getStatus, problemDetailFields, sortRows } from "../../leader/problems/utils";

export function useMyProblems() {
  const now = useNow(60_000);
  const [items, setItems] = useState<DmMyProblem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const refresh = useCallback(() => setRetry((value) => value + 1), []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    meetingApi
      .myProblems()
      .then((list) => {
        if (alive) setItems(list);
      })
      .catch((err) => {
        if (alive) setError(err instanceof Error ? err.message : "Gagal memuat daftar masalah.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [retry]);

  const rows = useMemo<ProblemRow[]>(() => {
    if (!now || !items) return [];
    const built = items.map((p): ProblemRow => {
      const due = p.dueDate ?? "";
      const status = getStatus(p.status === "resolved", due, now);
      return {
        id: String(p.id),
        canEdit: p.canEdit ?? true,
        date: p.date,
        sessionLabel: p.sessionLabel ?? "-",
        line: p.lineCode ?? "-",
        lineCodes: p.lineCodes,
        pics: p.pics,
        problem: p.problem,
        ...problemDetailFields(p),
        picName: p.picName,
        picDept: p.picDept ?? null,
        due,
        status,
        overdueMs:
          status === "escalated" ? now.getTime() - new Date(due).getTime() : 0,
        sample: false,
      };
    });
    return sortRows(built);
  }, [now, items]);

  const toggleSolved = useCallback(
    async (id: string, currentlySolved: boolean) => {
      const next = currentlySolved ? "open" : "resolved";
      const previous = currentlySolved ? "resolved" : "open";
      const apply = (status: string) =>
        setItems(
          (prev) =>
            prev &&
            prev.map((p) => (String(p.id) === id ? { ...p, status } : p))
        );
      apply(next);
      try {
        await meetingApi.setProblemStatus(Number(id), next);
      } catch (err) {
        apply(previous);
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

    setItems((previous) =>
      previous
        ? previous.map((problem) =>
            String(problem.id) === id ? updated : problem
          )
        : previous
    );
  }, []);

  return useMemo(
    () => ({
      mine: rows,
      open: rows.filter((r) => r.status !== "solved"),
      escalated: rows.filter((r) => r.status === "escalated").length,
      solved: rows.filter((r) => r.status === "solved").length,
      ready: !loading && now !== null && items !== null,
      error,
      loading,
      refresh,
      toggleSolved,
      resolve,
      saveSolution,
    }),
    [rows, now, items, toggleSolved, resolve, saveSolution, loading, error, refresh]
  );
}
