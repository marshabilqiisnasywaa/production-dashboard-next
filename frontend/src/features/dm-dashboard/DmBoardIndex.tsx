"use client";
import { useUiText } from "@/locales/useUiText";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ChevronsRight } from "lucide-react";
import { publicApi } from "./api";
import type { DmBoardListItem } from "./api";
import { dmStatusLabels } from "./dmData";
import DmScorecard from "./scorecard/DmScorecard";
import "./DmDashboard.css";
import AttendanceDashboardPage from "./attendance/page";
import MasalahPage from "./masalah/MasalahPage";
import DmPerformance from "./performance/DmPerformance";

const FlowchartViewer = dynamic(() => import("./flowchart/FlowchartViewer"), { ssr: false });

type IndexTab = "line" | "kpi" | "rekap" | "masalah" | "flowchart" | "performance";

const TABS: { key: IndexTab; label: string }[] = [
  { key: "line", label: "Line" },
  { key: "kpi", label: "Scorecard" },
  { key: "rekap", label: "Rekap Absensi" },
  { key: "masalah", label: "Tracking Abnormal" },
  { key: "flowchart", label: "Dokumen" },
  { key: "performance", label: "Performance" },
];

type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; boards: DmBoardListItem[]; workshops: { id: number; name: string }[] };

type StatusFilter = "all" | DmBoardListItem["status"];

const FILTERS: { key: StatusFilter; label: string }[] = [
  { key: "running", label: "Berjalan" },
  { key: "idle", label: "Idle" },
  { key: "stopped", label: "Berhenti" },
  { key: "all", label: "Semua" },
];

/** Isi tab "Line": logika lama DmBoardIndex (fetch, cari, filter status, daftar per workshop). */
function LineBoards() {
  const { text: uiText } = useUiText();
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("running");

  const boards = state.kind === "ready" ? state.boards : [];
  const counts = useMemo(
    () => ({
      running: boards.filter((b) => b.status === "running").length,
      idle: boards.filter((b) => b.status === "idle").length,
      stopped: boards.filter((b) => b.status === "stopped").length,
    }),
    [boards]
  );
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return boards.filter(
      (b) =>
        (filter === "all" || b.status === filter) &&
        (!q || `${b.lineCode} ${b.lineName} ${b.workshopName}`.toLowerCase().includes(q))
    );
  }, [boards, query, filter]);

  useEffect(() => {
    let cancelled = false;
    setState({ kind: "loading" });
    Promise.all([publicApi.boards(), publicApi.workshops()])
      .then(([boards, workshops]) => {
        if (!cancelled) setState({ kind: "ready", boards, workshops });
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setState({ kind: "error", message: error instanceof Error ? error.message : "Terjadi kesalahan." });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  if (state.kind === "loading") {
    return (
      <div className="dmi-state" aria-busy="true">
        <p role="status">{uiText("Memuat daftar dashboard...")}</p>
      </div>
    );
  }

  if (state.kind === "error") {
    return (
      <div className="dmi-state">
        <h2 className="dm-state-title">{uiText("Daftar dashboard belum bisa dimuat")}</h2>
        <p role="alert">{uiText(state.message)}</p>
        <button type="button" className="dm-state-action" onClick={() => setAttempt((n) => n + 1)}>{uiText("Coba lagi")}</button>
      </div>
    );
  }

  if (state.workshops.length === 0) {
    return (
      <div className="dmi-state">
        <h2 className="dm-state-title">{uiText("Belum ada dashboard")}</h2>
        <p>{uiText("Admin perlu menambahkan workshop dan lini lebih dulu. Setiap lini otomatis punya satu dashboard.")}</p>
        <Link href="/dm-dashboard/masuk" className="dm-state-action">{uiText("Masuk sebagai Admin")}</Link>
      </div>
    );
  }

  const q = query.trim().toLowerCase();
  const groups = state.workshops
    .map((workshop) => ({
      ...workshop,
      items: visible.filter((board) => board.workshopId === workshop.id),
    }))
    .filter((workshop) =>
      workshop.items.length > 0 ||
      (filter === "all" && (!q || workshop.name.toLowerCase().includes(q)))
    );

  return (
    <>
      <header className="dmi-head">
        <h1>{uiText("Dashboard lini")}</h1>
        <p>
          {boards.length}{uiText(" lini · ")}{counts.running}{uiText(" berjalan · ")}{counts.idle}{uiText(" idle · ")}{counts.stopped}{uiText(" berhenti")}</p>
      </header>

      <div className="dmi-tools">
        <label className="dmi-search">
          <span className="dmi-sr">{uiText("Cari lini")}</span>
          <input
            type="search"
            placeholder={uiText("Cari lini atau workshop")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="dmi-filters" role="group" aria-label={uiText("Filter status")}>
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              className={`dmi-filter${filter === f.key ? " is-active" : ""}`}
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
            >
              {uiText(f.label)}
            </button>
          ))}
        </div>
        <Link href="/dm-dashboard/mekanisme" className="dmi-mech">
          {uiText("DM Mechanism")}
          <ChevronsRight size={16} aria-hidden="true" />
        </Link>
      </div>

      {groups.length === 0 && <p className="dmi-empty">{uiText("Tidak ada lini atau workshop yang cocok.")}</p>}

      {groups.map(({ id, name, items }) => (
        <section key={id} className="dmi-group" aria-label={name}>
          <h2>{name}</h2>
          <div className="dmi-grid">
            <Link href={`/dm-dashboard/workshop/${id}`} className="dmi-card">
              <span className="dmi-card__code">{uiText("DM Workshop")}</span>
              <span className="dmi-card__name">{uiText("Struktur Tim ")}{name}</span>
            </Link>
            {items.map((board) => (
              <Link key={board.slug} href={`/dm-dashboard/${board.slug}`} className="dmi-card">
                <span className="dmi-card__code">{board.lineCode}</span>
                <span className="dmi-card__name">{board.lineName}</span>
                <span className={`dmi-status is-${board.status}`}>
                  <i aria-hidden="true" />
                  {uiText(dmStatusLabels[board.status])}
                </span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

/** Penampung sementara untuk tab yang isinya belum dibuat. */
function TabPlaceholder({ title, text }: { title: string; text: string }) {
  const { text: uiText } = useUiText();
  return (
    <div className="dmi-state">
      <h1 className="dmi-placeholder-title">{uiText(title)}</h1>
      <p>{text}</p>
    </div>
  );
}

export default function DmBoardIndex() {
  const { text: uiText } = useUiText();
  const [tab, setTab] = useState<IndexTab>("line");

  return (
    <main className={`dm-root dm-root--index${tab === "kpi" ? " dm-root--tv" : ""}`}>
      <svg className="dmi-bg" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">
        <g stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
          <path d="M1130 -70 1500 560H760L1130 -70Z" opacity="0.5" />
          <path d="M1130 120 1370 530H890L1130 120Z" opacity="0.4" />
          <path d="M1130 270 1255 500H1005L1130 270Z" opacity="0.3" />
          <path d="M150 560 380 960H-80L150 560Z" opacity="0.4" />
          <path d="M150 680 270 900H30L150 680Z" opacity="0.3" />
          <path d="M610 760 668 860H552L610 760Z" opacity="0.25" />
        </g>
        <path d="M1130 270 1255 500H1005L1130 270Z" fill="currentColor" opacity="0.06" />
        <path d="M150 680 270 900H30L150 680Z" fill="currentColor" opacity="0.06" />
      </svg>
      <div className="dmi">
        <nav className="dmi-top" aria-label={uiText("Navigasi utama")}>
          <span className="dmi-brand"><img src="/assets/Logo-DM.png" alt={uiText("DM Triangle Team") as string} /><span>{uiText("DM Triangle Team")}</span></span>
          <div className="dmi-tabs" role="tablist" aria-label={uiText("Menu dashboard")}>
            {TABS.map((t) => (
              <button
                key={t.key}
                id={`dmi-tab-${t.key}`}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                aria-controls={`dmi-panel-${t.key}`}
                className={`dmi-tab${tab === t.key ? " is-active" : ""}`}
                onClick={() => setTab(t.key)}
              >
                {uiText(t.label)}
              </button>
            ))}
          </div>
          <Link href="/dm-dashboard/masuk" className="dmi-login">{uiText("Masuk")}</Link>
        </nav>

        {/* LineBoards tetap ter-mount saat pindah tab, jadi data dan filter tidak hilang. */}
        <div id="dmi-panel-line" role="tabpanel" aria-labelledby="dmi-tab-line" className="dmi-panel" hidden={tab !== "line"}>
          <LineBoards />
        </div>

        {tab === "kpi" && (
          <div id="dmi-panel-kpi" role="tabpanel" aria-labelledby="dmi-tab-kpi" className="dmi-panel">
            <DmScorecard canExport />
          </div>
        )}

{tab === "rekap" && (
  <div
    id="dmi-panel-rekap"
    role="tabpanel"
    aria-labelledby="dmi-tab-rekap"
    className="dmi-panel"
  >
    <AttendanceDashboardPage />
  </div>
)}
{tab === "masalah" && (
  <div id="dmi-panel-masalah" role="tabpanel" aria-labelledby="dmi-tab-masalah" className="dmi-panel">
    <MasalahPage />
  </div>
)}

{tab === "flowchart" && (
  <div
    id="dmi-panel-flowchart"
    role="tabpanel"
    aria-labelledby="dmi-tab-flowchart"
    className="dmi-panel"
  >
    <FlowchartViewer />
  </div>
)}
{tab === "performance" && (
  <div id="dmi-panel-performance" role="tabpanel" aria-labelledby="dmi-tab-performance" className="dmi-panel">
    <DmPerformance />
  </div>
)}
      </div>
    </main>
  );
}