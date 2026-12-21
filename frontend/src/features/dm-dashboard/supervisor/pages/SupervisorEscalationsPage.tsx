"use client";
import { useUiText } from "@/locales/useUiText";


import { useEffect, useMemo, useState } from "react";
import { ProblemTable } from "../../leader/problems/components/ProblemTable";
import { ProblemLoadError } from "../../leader/problems/components/ProblemLoadError";
import type { ProblemFilter } from "../../leader/problems/types";
import { countByStatus, formatOverdue } from "../../leader/problems/utils";
import "../../leader/problems/problems.css";
import { useSupervisor } from "../SupervisorProvider";

const DAY_MS = 24 * 60 * 60 * 1000;

export default function SupervisorEscalationsPage() {
  const { text: uiText, locale: uiLocale } = useUiText();
  const { escalatedRows, allProblemRows, escalationsError, escalationsReady, refreshEscalations, toggleProblemSolved, resolveProblem, saveProblemSolution } = useSupervisor();
  const [actionError, setActionError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  async function handleToggleSolved(id: string, currentlySolved: boolean) {
    setActionError(null);
    try {
      await toggleProblemSolved(id, currentlySolved);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Status masalah gagal disimpan.");
    }
  }
  const [statusFilter, setStatusFilter] = useState<ProblemFilter>("all");
  const [lineFilter, setLineFilter] = useState("all");

  const counts = useMemo(() => countByStatus(allProblemRows), [allProblemRows]);

  const lines = useMemo(
    () =>
      [
        ...new Set(
          allProblemRows.map((row) => row.line).filter((line) => line && line !== "-"),
        ),
      ].sort(),
    [allProblemRows],
  );

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();

    return allProblemRows.filter((row) => {
      const matchesSearch =
        !query ||
        [row.problem, row.line, row.picName, row.sessionLabel, row.date].some((value) =>
          String(value ?? "").toLowerCase().includes(query),
        );

      const matchesStatus = statusFilter === "all" || row.status === statusFilter;

      const matchesLine = lineFilter === "all" || row.line === lineFilter;

      return matchesSearch && matchesStatus && matchesLine;
    });
  }, [allProblemRows, search, statusFilter, lineFilter]);

  const hasFilters = search !== "" || statusFilter !== "all" || lineFilter !== "all";
  const lateOverDay = escalatedRows.filter((row) => row.overdueMs > DAY_MS).length;
  const overdueMax = escalatedRows.reduce((max, row) => Math.max(max, row.overdueMs), 0);

  function resetFilters() {
    setSearch("");
    setStatusFilter("all");
    setLineFilter("all");
  }

  return (
    <div className="dml-pb">
      <div className="dml-page-head dml-pb-heading">
        <div>
          <h1>{uiText("Eskalasi Masalah")}</h1>
          <p>{uiText("Daftar masalah dari semua PIC yang melewati tenggat waktu (due date) dan belum diselesaikan.")}</p>
        </div>
      </div>

      <div className="dml-pb-summary">
        <div className="dml-pb-stat">
          <span className="dml-pb-stat__label">{uiText("Total Eskalasi")}</span>
          <strong>{escalatedRows.length}</strong>
        </div>

        <div className="dml-pb-stat">
          <span className="dml-pb-stat__label">{uiText("Terlambat > 1 Hari")}</span>
          <strong>{lateOverDay}</strong>
        </div>

        <div className="dml-pb-stat">
          <span className="dml-pb-stat__label">{uiText("Line Terdampak")}</span>
          <strong>{lines.length}</strong>
        </div>

        <div className="dml-pb-stat">
          <span className="dml-pb-stat__label">{uiText("Terlama")}</span>
          <strong>{overdueMax > 0 ? formatOverdue(overdueMax, uiLocale) : "-"}</strong>
        </div>
      </div>

      <section className="dml-pb-panel">
        <div className="dml-pb-toolbar">
          <div className="dml-pb-search">
            <input
              type="search"
              aria-label={uiText("Cari masalah")}
              placeholder={uiText("Cari masalah, PIC, line, atau sesi...")}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <div className="dml-pb-filters">
            <select
              aria-label={uiText("Filter status")}
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as ProblemFilter)}
            >
              <option value="all">{uiText("Semua status (")}{counts.all})</option>
              <option value="unsolved">{uiText("Belum selesai (")}{counts.unsolved})</option>
              <option value="escalated">{uiText("Eskalasi SPV (")}{counts.escalated})</option>
              <option value="solved">{uiText("Selesai (")}{counts.solved})</option>
            </select>

            <select
              aria-label={uiText("Filter line")}
              value={lineFilter}
              onChange={(event) => setLineFilter(event.target.value)}
            >
              <option value="all">{uiText("Semua line")}</option>
              {lines.map((line) => (
                <option key={line} value={line}>
                  {uiText(line)}
                </option>
              ))}
            </select>

            {hasFilters && (
              <button
                type="button"
                className="dml-pb-reset"
                onClick={resetFilters}
              >{uiText("Reset")}</button>
            )}
          </div>
        </div>

        {actionError && <p role="alert">{actionError}</p>}
        {escalationsError ? <ProblemLoadError error={escalationsError} onRetry={refreshEscalations} /> : !escalationsReady ? <div className="dml-empty">{uiText("Memuat eskalasi masalah...")}</div> : <ProblemTable
          rows={visible}
          onToggleSolved={handleToggleSolved}
          onResolve={resolveProblem}
          onSaveSolution={saveProblemSolution}
          emptyMessage={hasFilters ? uiText("Tidak ada masalah yang sesuai dengan filter.") : uiText("Tidak ada masalah yang tercatat saat ini.")}
        />}
      </section>
    </div>
  );
}
