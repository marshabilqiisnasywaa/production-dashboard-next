"use client";
import { useUiText } from "@/locales/useUiText";
import { useCallback, useEffect, useRef, useState } from "react";
import { KeyRound } from "lucide-react";
import { ApiError, biSsoApi } from "../api";
import type { DmBiSsoStatus, DmBiSyncStatus } from "../api";

const RUNNING = ["starting", "waiting_login", "connecting"];
const RECENT_MS = 30 * 60 * 1000;
const FAILURE_TEXT: Record<string, string> = {
  busy: "Kolektor sedang sinkron. Coba lagi 1-2 menit lagi.",
  timeout: "Login SSO tidak selesai dalam 5 menit. Klik Login SSO lagi.",
  denied: "Login SSO dibatalkan di browser.",
  browser: "Browser di PC server tidak bisa dibuka.",
  state: "Login SSO dibatalkan karena data balasan tidak cocok. Coba lagi.",
  exchange: "SSO menolak login. Coba lagi.",
  bi_not_opened: "Login SSO berhasil, tapi dashboard BI menolak sesinya.",
  sync_failed: "Login SSO berhasil, tapi sinkron BI gagal. Cek status sinkron di bawah tabel.",
  stopped: "Proses login di server berhenti sebelum selesai. Klik Login SSO lagi.",
  launch: "Kolektor BI tidak berjalan di server. Klik Login SSO lagi.",
};

function recent(value: string | null) {
  return !!value && Date.now() - new Date(value).getTime() < RECENT_MS;
}

function daysLeft(value: string | null) {
  if (!value) return 0;
  return Math.max(1, Math.ceil((new Date(value).getTime() - Date.now()) / 86400000));
}

export default function BiSsoBar({
  sync,
  onSynced,
}: {
  sync: DmBiSyncStatus | null;
  onSynced: () => void;
}) {
  const { text: uiText } = useUiText();
  const [status, setStatus] = useState<DmBiSsoStatus | null>(null);
  const [hidden, setHidden] = useState(false);
  const [sending, setSending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const wasRunning = useRef(false);

  const load = useCallback(() => {
    biSsoApi
      .status()
      .then(setStatus)
      .catch((error: unknown) => {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) setHidden(true);
      });
  }, []);

  useEffect(load, [load]);

  const login = status?.login;
  const running = !!login && RUNNING.includes(login.status);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(load, 2000);
    return () => window.clearInterval(timer);
  }, [running, load]);

  useEffect(() => {
    if (running) wasRunning.current = true;
    else if (wasRunning.current && login) {
      wasRunning.current = false;
      if (login.status === "success") onSynced();
    }
  }, [running, login, onSynced]);

  if (hidden || !status || !login) return null;

  const start = () => {
    setSending(true);
    setActionError(null);
    biSsoApi
      .login()
      .then(setStatus)
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 409) load();
        else setActionError(error instanceof Error ? error.message : "Terjadi kesalahan.");
      })
      .finally(() => setSending(false));
  };

  const stopped = sync?.lastStatus === "auth_required";
  const tone = running ? "busy" : status.connected ? "ok" : stopped ? "bad" : "idle";
  const summary = status.connected
    ? uiText("SSO BI terhubung, berlaku {{v0}} hari lagi", { v0: daysLeft(status.expiresAt) })
    : stopped
      ? uiText("Sesi BI habis dan sinkron berhenti. Login SSO untuk menyambungkan lagi.")
      : uiText("SSO BI belum terhubung. Sinkron masih memakai sesi lama.");
  const progress =
    login.status === "starting"
      ? uiText("Membuka halaman login SSO di browser PC server...")
      : login.status === "waiting_login"
        ? uiText("Selesaikan login SSO di tab browser yang terbuka di PC server. Kalau browser itu sudah login SSO, proses ini selesai sendiri. Batas waktu 5 menit.")
        : login.status === "connecting"
        ? uiText("Login berhasil. Membuka BI dan menyinkronkan data...")
        : null;
  const failure =
    login.status === "failed" && recent(login.finishedAt)
      ? uiText(FAILURE_TEXT[login.detail ?? ""] ?? "Login SSO gagal karena kesalahan di server. Coba lagi.")
      : null;
  const success = login.status === "success" && recent(login.finishedAt);

  return (
    <section className={`bi-sso is-${tone}`} aria-label={uiText("Login SSO BI")}>
      <div className="bi-sso-row">
        <span className="bi-sso-dot" aria-hidden="true" />
        <div className="bi-sso-text" role="status" aria-live="polite">
          <strong>{summary}</strong>
          {progress && <span>{progress}</span>}
          {success && <span>{uiText("Login SSO berhasil dan data BI sudah disinkron.")}</span>}
        </div>
        <button
          type="button"
          className="bi-sso-btn"
          onClick={start}
          disabled={running || sending}
        >
          <KeyRound size={16} strokeWidth={1.8} aria-hidden="true" />
          {status.connected ? uiText("Login ulang SSO") : uiText("Login SSO")}
        </button>
      </div>
      {(failure || actionError) && (
        <p className="bi-sso-error" role="alert">
          {failure ?? uiText(actionError ?? "")}
        </p>
      )}
    </section>
  );
}
