"use client";
import { useUiText } from "@/locales/useUiText";

import { useEffect, useMemo, useState } from "react";
import { Pencil, RefreshCw, RotateCcw } from "lucide-react";
import { CategoryCodeBadges } from "../leader/problems/components/CategoryCodeBadges";
import { ProblemLoadError } from "../leader/problems/components/ProblemLoadError";
import { defaultRange } from "../scorecard/useScorecardData";
import {
  BI_STATUS_LABEL,
  matchesBiTable,
  NO_BI_TABLE,
  type BiRow,
  type BiRowStatus,
} from "../masalah/biRows";
import { useBiFaults } from "../masalah/useBiFaults";
import BiFaultEditDialog from "./BiFaultEditDialog";
import BiSsoBar from "./BiSsoBar";
import {
  HistoryChip,
  HistoryPager,
  type HistoryChipTone,
} from "./HistoryParts";
import "../leader/problems/problems.css";
import "./PapercardProblems.css";
import "./BiProblems.css";

const PAGE_SIZE = 15;

const STATUS_ORDER: BiRowStatus[] = [
  "open",
  "inProgress",
  "executed",
  "solved",
  "withdrawn",
];

const STATUS_TONE: Record<BiRowStatus, HistoryChipTone> = {
  open: "red",
  inProgress: "wait",
  executed: "wait",
  solved: "ok",
  withdrawn: "muted",
  unknown: "muted",
};

const HEADINGS = [
  "Tanggal",
  "Input By",
  "Line",
  "Kategori",
  "Masalah",
  "Solusi",
  "PIC",
  "Status",
  "Aksi",
];

const COLUMNS = [
  "date",
  "reporter",
  "line",
  "category",
  "problem",
  "solution",
  "pic",
  "status",
  "action",
];

const syncTime = (value: string | null) =>
  value ? value.replace("T", " ").slice(0, 16) : null;

export default function BiProblems({
  adminLayout = true,
}: {
  adminLayout?: boolean;
}) {
  const { text: uiText } = useUiText();
  const [range, setRange] = useState(defaultRange);
  const [table, setTable] = useState(NO_BI_TABLE);
  const [attempt, setAttempt] = useState(0);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<BiRow | null>(null);
  const state = useBiFaults(range, attempt);
  const retry = () => setAttempt((value) => value + 1);

  useEffect(() => {
    setPage(1);
  }, [table, range]);

  const base = useMemo(
    () => (state.kind === "ready" ? state.rows : []),
    [state]
  );
  const visible = useMemo(
    () => base.filter((row) => matchesBiTable(row, table)),
    [base, table]
  );
  const lines = useMemo(
    () =>
      [...new Set([...base.map((row) => row.line), table.line])]
        .filter(Boolean)
        .sort() as string[],
    [base, table.line]
  );
  const areas = useMemo(
    () =>
      [...new Set([...base.map((row) => row.dmArea), table.dmArea])]
        .filter(Boolean)
        .sort() as string[],
    [base, table.dmArea]
  );
  const categories = useMemo(
    () =>
      [
        ...new Map(
          base.flatMap((row) =>
            row.categoryCodes
              ? [
                  [
                    row.categoryCodes[0],
                    row.categoryLabels?.[0] ?? row.categoryCodes[0],
                  ] as [string, string],
                ]
              : []
          )
        ),
      ].sort(([a], [b]) => a.localeCompare(b)),
    [base]
  );
  const count = (status: BiRowStatus) =>
    base.filter((row) => row.status === status).length;
  const set = (patch: Partial<typeof NO_BI_TABLE>) =>
    setTable((current) => ({ ...current, ...patch }));
  const loading = state.kind === "loading";
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const shown = visible.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const sync = state.kind === "ready" ? state.sync : null;

  return (
    <div
      className={
        "dml-pb dm-papercard-problems bi-problems" +
        (adminLayout ? " is-admin" : "")
      }
    >
      {adminLayout && <BiSsoBar sync={sync} onSynced={retry} />}
      <section
        className="dml-pb-panel"
        aria-label={uiText("Log masalah Mesin")}
        aria-busy={loading}
      >
        <div className="dml-pb-toolbar">
          <div className="dml-pb-search">
            <input
              type="search"
              aria-label={uiText("Cari masalah Mesin")}
              placeholder={uiText(
                "Cari tiket, masalah, PIC, line, atau aset..."
              )}
              value={table.search}
              onChange={(event) => set({ search: event.target.value })}
            />
          </div>
          <div className="bi-actions">
            <button
              type="button"
              className="tm-icon-btn"
              data-tip={uiText("Reset filter")}
              aria-label={uiText("Reset filter")}
              onClick={() => {
                setTable(NO_BI_TABLE);
                setRange(defaultRange());
              }}
            >
              <RotateCcw size={16} strokeWidth={1.8} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="tm-icon-btn"
              data-tip={uiText("Muat ulang")}
              aria-label={uiText("Muat ulang")}
              disabled={loading}
              onClick={retry}
            >
              <RefreshCw size={16} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>
          <div className="dml-pb-filters">
            <label className="dm-papercard-date">
              {uiText("Dari")}
              <input
                type="date"
                aria-label={uiText("Tanggal mulai")}
                value={range.from}
                max={range.to}
                onChange={(event) =>
                  event.target.value &&
                  setRange({ ...range, from: event.target.value })
                }
              />
            </label>
            <label className="dm-papercard-date">
              {uiText("Sampai")}
              <input
                type="date"
                aria-label={uiText("Tanggal akhir")}
                value={range.to}
                min={range.from}
                onChange={(event) =>
                  event.target.value &&
                  setRange({ ...range, to: event.target.value })
                }
              />
            </label>
            <select
              aria-label={uiText("Filter status")}
              value={table.status}
              onChange={(event) => set({ status: event.target.value })}
            >
              <option value="">
                {uiText("Semua status")} ({base.length})
              </option>
              {STATUS_ORDER.map((status) => (
                <option key={status} value={status}>
                  {uiText(BI_STATUS_LABEL[status])} ({count(status)})
                </option>
              ))}
            </select>
            <select
              aria-label={uiText("Filter line")}
              value={table.line}
              onChange={(event) => set({ line: event.target.value })}
            >
              <option value="">{uiText("Semua line")}</option>
              {lines.map((line) => (
                <option key={line} value={line}>
                  {line}
                </option>
              ))}
            </select>
            <select
              aria-label={uiText("Filter area DM")}
              value={table.dmArea}
              onChange={(event) => set({ dmArea: event.target.value })}
            >
              <option value="">{uiText("Semua area DM")}</option>
              {areas.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
            <select
              aria-label={uiText("Filter kategori masalah")}
              value={table.category}
              onChange={(event) => set({ category: event.target.value })}
            >
              <option value="">{uiText("Semua kategori")}</option>
              {categories.map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {state.kind === "error" ? (
          <ProblemLoadError error={state.message} onRetry={retry} />
        ) : loading ? (
          <div className="dml-empty" role="status">
            {uiText("Memuat tiket BI...")}
          </div>
        ) : (
          <>
            <div
              className="dml-pb-table-wrap"
              tabIndex={0}
              role="region"
              aria-label={uiText(
                "Tabel masalah Mesin, geser untuk melihat semua kolom"
              )}
            >
              <table className="dml-pb-table bi-table">
                <colgroup>
                  {COLUMNS.map((column) => (
                    <col key={column} className={`bi-col-${column}`} />
                  ))}
                </colgroup>
                <thead>
                  <tr>
                    {HEADINGS.map((heading) => (
                      <th key={heading} scope="col">
                        {uiText(heading)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {shown.length === 0 ? (
                    <tr>
                      <td colSpan={HEADINGS.length} className="dml-empty">
                        {base.length
                          ? uiText("Tidak ada data yang cocok dengan filter.")
                          : uiText("Belum ada tiket BI pada periode ini.")}
                      </td>
                    </tr>
                  ) : (
                    shown.map((row) => (
                      <tr key={row.key}>
                        <td>
                          {row.date ?? "–"}
                          {row.time && <div className="bi-sub">{row.time}</div>}
                        </td>
                        <td>{row.inputBy ?? "–"}</td>
                        <td>{row.line ?? "–"}</td>
                        <td>
                          {row.categoryCodes ? (
                            <CategoryCodeBadges
                              categories={row.categoryLabels}
                              codes={row.categoryCodes}
                            />
                          ) : row.categories.length ? (
                            row.categories.join(" · ")
                          ) : (
                            "–"
                          )}
                        </td>
                        <td>
                          <div className="bi-title">{row.problem ?? "–"}</div>
                          {row.problemDetail && <div>{row.problemDetail}</div>}
                          <div className="bi-sub">
                            {[row.faultCode, row.assetName, row.dmArea]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        </td>
                        <td>
                          <div>{row.solution ?? "–"}</div>
                          {row.cause && (
                            <div className="bi-sub">
                              {uiText("Penyebab")}: {row.cause}
                            </div>
                          )}
                        </td>
                        <td>{row.pics.length ? row.pics.join(", ") : "–"}</td>
                        <td>
                          <HistoryChip tone={STATUS_TONE[row.status]}>
                            {uiText(BI_STATUS_LABEL[row.status])}
                          </HistoryChip>
                          {row.sourceMissing && (
                            <div className="bi-sub">
                              {uiText("Tidak ada di BI lagi")}
                            </div>
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="bi-edit-btn"
                            title={uiText("Edit tiket")}
                            aria-label={`${uiText("Edit tiket")} ${
                              row.faultCode
                            }`}
                            onClick={() => setEditing(row)}
                          >
                            <Pencil
                              size={14}
                              strokeWidth={1.8}
                              aria-hidden="true"
                            />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {visible.length > PAGE_SIZE && (
              <HistoryPager
                page={current}
                pageSize={PAGE_SIZE}
                total={visible.length}
                unitName={uiText("tiket")}
                onPageChange={setPage}
              />
            )}

            <p className="tm-table-foot" role="status">
              <strong>{visible.length}</strong>
              {uiText(" dari")} <strong>{base.length}</strong>
              {uiText(
                " tiket BI. Data hanya dibaca dari dashboard BI, jam sesuai BI."
              )}
              {sync && (
                <>
                  {" "}
                  {sync.stale
                    ? uiText(
                        "Sinkronisasi BI terlambat. Data terakhir berhasil masuk: "
                      )
                    : uiText("Sinkron terakhir: ")}
                  {syncTime(sync.lastSuccessAt) ?? "–"}
                </>
              )}
            </p>
          </>
        )}
      </section>
      {editing && (
        <BiFaultEditDialog
          key={editing.faultCode}
          row={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            retry();
          }}
        />
      )}
    </div>
  );
}
