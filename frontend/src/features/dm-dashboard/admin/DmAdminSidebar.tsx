"use client";
import { useUiText } from "@/locales/useUiText";

import Link from "next/link";
import { useState } from "react";
import type { ReactNode } from "react";
import { IconLogout, IconHistory } from "@/components/ui/icons";
import { setToken } from "../api";
import { BookOpen,
  CalendarClock, ChevronDown,
  Gauge as IconGauge,
  ListTree,
  Workflow,
} from "lucide-react";
import {
  SIDEBAR_ID,
  SidebarCloseButton,
  useSidebar,
} from "@/components/ui/SidebarProvider";

export type DmAdminTabKey =
  | "dashboard"
  | "workshop"
  | "users"
  | "papercard"
  | "mpv"
  | "flowchart"
  | "abnormal"
  | "mechanism"
  | "attendance"
  | "problems"
  | "fivewhy"
  | "standard"
  | "history"
  | "sqdip"
  | "history-import"
  | "perf";

interface DmAdminSidebarProps {
  isAdmin: boolean;
  activeTab: DmAdminTabKey;
  onSelectTab: (tab: DmAdminTabKey) => void;
  onLogout?: () => void;
}

function FactoryIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 20a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8l-7 5V8l-7 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
      <path d="M17 18h1" />
      <path d="M12 18h1" />
      <path d="M7 18h1" />
    </svg>
  );
}

function ChartIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="6" y1="20" x2="6" y2="12" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="18" y1="20" x2="18" y2="9" />
    </svg>
  );
}

function TrophyIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
      <path d="M4 22h16" />
      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
      <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
      <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
    </svg>
  );
}

function ClipboardCheckIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="m9 14 2 2 4-4" />
    </svg>
  );
}

function UsersGroupIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function ArrowLeftIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m12 19-7-7 7-7" />
      <path d="M19 12H5" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="7" height="7" x="3" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="14" rx="1" />
      <rect width="7" height="7" x="3" y="14" rx="1" />
    </svg>
  );
}

type NavGroupItem = {
  tab: DmAdminTabKey;
  label: string;
  icon: ReactNode;
};

/** Menu induk yang bisa dibuka-tutup. Klik induk hanya membuka daftar, bukan pindah halaman. */
function NavGroup({
  id,
  label,
  icon,
  items,
  activeTab,
  onSelect,
}: {
  id: string;
  label: string;
  icon: ReactNode;
  items: NavGroupItem[];
  activeTab: DmAdminTabKey;
  onSelect: (tab: DmAdminTabKey) => void;
}) {
  const { text: uiText } = useUiText();
  const hasActive = items.some((item) => item.tab === activeTab);
  const [open, setOpen] = useState(hasActive);

  return (
    <div className="dm-admin-nav-group">
      <button
        type="button"
        className={`dm-admin-nav-btn dm-admin-nav-parent${hasActive ? " has-active" : ""}`}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="dm-admin-nav-icon">{icon}</span>
        <span>{uiText(label)}</span>
        <ChevronDown size={16} className="dm-admin-nav-chevron" aria-hidden="true" />
      </button>

      <div id={id} className="dm-admin-nav-sub" hidden={!open}>
        {items.map((item) => (
          <button
            key={item.tab}
            type="button"
            className={`dm-admin-nav-btn ${activeTab === item.tab ? "is-active" : ""}`}
            aria-current={activeTab === item.tab ? "page" : undefined}
            onClick={() => onSelect(item.tab)}
          >
            <span className="dm-admin-nav-icon">{item.icon}</span>
            <span>{uiText(item.label)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default function DmAdminSidebar({
  isAdmin,
  activeTab,
  onSelectTab,
  onLogout,
}: DmAdminSidebarProps) {
  const { text: uiText } = useUiText();
  const sidebar = useSidebar();
  const state = `${sidebar?.open ? " is-open" : ""}${
    sidebar?.collapsed ? " is-collapsed" : ""
  }`;
  const select = (tab: DmAdminTabKey) => {
    onSelectTab(tab);
    sidebar?.close();
  };
  return (
    <aside id={SIDEBAR_ID} className={`dm-admin-sidebar${state}`}>
      {/* Brand / Logo */}
      <div className="dm-admin-sidebar-brand">
        <span className="dml-logo">
          <img src="/assets/Logo-DM.png" alt="DM" />
        </span>
        <div className="dm-admin-brand-copy">
          <div className="dm-admin-brand-row">
            <strong>{uiText("DM Digital")}</strong>
          </div>
        </div>
        <SidebarCloseButton />
      </div>

      {/* Menu Navigasi */}
      <nav className="dm-admin-sidebar-nav" aria-label={uiText("Menu Admin")}>
        <div className="dm-admin-nav-heading">
          {isAdmin ? uiText("PENGATURAN LINI") : uiText("MENU")}
        </div>

        {/* <button
          type="button"
          className={`dm-admin-nav-btn ${activeTab === "dashboard" ? "is-active" : ""}`}
          onClick={() => select("dashboard")}
        >
          <span className="dm-admin-nav-icon"><ChartIcon /></span>
          <span>Dashboard</span>
        </button> */}

        {isAdmin ? (
          <>
            <button
              type="button"
              className={`dm-admin-nav-btn ${
                activeTab === "workshop" ? "is-active" : ""
              }`}
              onClick={() => select("workshop")}
            >
              <span className="dm-admin-nav-icon">
                <FactoryIcon />
              </span>
              <span>{uiText("Lini, Workshop & Tim")}</span>
            </button>

            <button
              type="button"
              className={`dm-admin-nav-btn ${
                activeTab === "users" ? "is-active" : ""
              }`}
              onClick={() => select("users")}
            >
              <span className="dm-admin-nav-icon">
                <UsersGroupIcon />
              </span>
              <span>{uiText("User")}</span>
            </button>

            <button
              type="button"
              className={`dm-admin-nav-btn ${
                activeTab === "papercard" ? "is-active" : ""
              }`}
              onClick={() => select("papercard")}
            >
              <span className="dm-admin-nav-icon">
                <ClipboardCheckIcon />
              </span>
              <span>{uiText("Papercard & Meeting")}</span>
            </button>

            <button
              type="button"
              className={`dm-admin-nav-btn ${
                activeTab === "standard" ? "is-active" : ""
              }`}
              onClick={() => select("standard")}
            >
              <span className="dm-admin-nav-icon">
                <ClipboardCheckIcon />
              </span>
              <span>{uiText("Usulan Standar")}</span>
            </button>
            
            <button
              type="button"
              className={`dm-admin-nav-btn ${
                activeTab === "mpv" ? "is-active" : ""
              }`}
              onClick={() => select("mpv")}
            >
              <span className="dm-admin-nav-icon">
                <TrophyIcon />
              </span>
              <span>{uiText("MVP of The Month")}</span>
            </button>

            <button
              type="button"
              className={`dm-admin-nav-btn ${
                activeTab === "problems" ? "is-active" : ""
              }`}
              onClick={() => select("problems")}
            >
              <span className="dm-admin-nav-icon">
                <ClipboardCheckIcon />
              </span>
              <span>{uiText("Tracking Masalah")}</span>
            </button>

            <button
              type="button"
              className={`dm-admin-nav-btn ${
                activeTab === "abnormal" ? "is-active" : ""
              }`}
              onClick={() => select("abnormal")}
            >
              <span className="dm-admin-nav-icon">
                <ListTree size={18} />
              </span>
              <span>{uiText("Kategori Abnormal")}</span>
            </button>

            <button
  type="button"
  className={`dm-admin-nav-btn ${
    activeTab === "fivewhy" ? "is-active" : ""
  }`}
  onClick={() => select("fivewhy")}
>
  <span className="dm-admin-nav-icon">
    <ListTree size={18} />
  </span>
  <span>{uiText("5Why & PDCA")}</span>
</button>
          </>
        ) : (
          <Link href="/dm-dashboard/akun" className="dm-admin-nav-btn">
            <span className="dm-admin-nav-icon">
              <UsersGroupIcon />
            </span>
            <span>{uiText("Akun saya")}</span>
          </Link>
        )}

        {isAdmin && (
          <>
            <NavGroup
              id="dm-nav-history"
              label="History"
              icon={<IconHistory size={18} />}
              activeTab={activeTab}
              onSelect={select}
              items={[
                { tab: "attendance", label: "Rekap Presensi", icon: <ClipboardCheckIcon /> },
                { tab: "history", label: "Arsip", icon: <IconHistory size={16} /> },
                { tab: "history-import", label: "Impor Histori Excel", icon: <IconHistory size={16} /> },
              ]}
            />

                        <div className="dm-admin-nav-heading">{uiText("KPI MONITORING")}</div>
            <NavGroup
              id="dm-nav-kpi"
              label="Data KPI"
              icon={<ChartIcon />}
              activeTab={activeTab}
              onSelect={select}
              items={[
                { tab: "sqdip", label: "SQDIP", icon: <ChartIcon /> },
                { tab: "perf", label: "OTP, Output, WIP & OPE", icon: <IconGauge size={16} /> },
              ]}
            />

            <div className="dm-admin-nav-divider" role="separator" />
            <NavGroup
              id="dm-nav-info-settings"
              label="DM Info Settings"
              icon={<BookOpen size={18} />}
              activeTab={activeTab}
              onSelect={select}
              items={[
                { tab: "flowchart", label: "Dokumen DM", icon: <Workflow size={16} /> },
                { tab: "mechanism", label: "Mekanisme DM", icon: <CalendarClock size={16} /> },
              ]}
            />
          </>
        )}

        {/* <div className="dm-admin-nav-heading">ROLE VIEW</div>

        <Link href="/dm-dashboard/leader" className="dm-admin-nav-btn">
          <span className="dm-admin-nav-icon">
            <ClipboardCheckIcon />
          </span>
          <span>Dashboard Leader</span>
        </Link>

        <Link href="/dm-dashboard/member" className="dm-admin-nav-btn">
          <span className="dm-admin-nav-icon">
            <ClipboardCheckIcon />
          </span>
          <span>Portal Member</span>
        </Link>

        <Link href="/dm-dashboard/supervisor" className="dm-admin-nav-btn">
          <span className="dm-admin-nav-icon">
            <UsersGroupIcon />
          </span>
          <span>Supervisor</span>
        </Link> */}
      </nav>
    </aside>
  );
}
