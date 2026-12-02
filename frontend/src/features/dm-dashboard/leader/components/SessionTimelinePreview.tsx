"use client";

import { useUiText } from "@/locales/useUiText";
import type { TimelineModel, TimelineSession } from "../timelineTypes";

type Props = {
  model: TimelineModel | null;
  session: TimelineSession | null;
  error: string | null;
  onNext: () => void;
};

export function SessionTimelinePreview({
  model,
  session,
  error,
  onNext,
}: Props) {
  const { text: uiText } = useUiText();
  const sessionIndex = session
    ? model?.sessions.findIndex((item) => item.id === session.id) ?? -1
    : -1;

  return (
    <section className="dml-header-timeline" aria-label={uiText("Timeline hari ini")}>
      <div className="dml-header-timeline__content" aria-live="polite">
        <span className="dml-header-timeline__label">{uiText("Timeline hari ini")}</span>
        {error ? (
          <strong>{uiText("Data tidak tersedia")}</strong>
        ) : !model ? (
          <strong>{uiText("Memuat timeline…")}</strong>
        ) : session ? (
          <>
            <div className="dml-header-timeline__session">
              <strong title={session.name}>{session.name}</strong>
              <span>{session.time}</span>
            </div>
            <span
              className={`dml-header-timeline__status is-${session.status}`}
            >
              {uiText(session.statusLabel)}
            </span>
          </>
        ) : (
          <strong>{uiText("Belum ada sesi hari ini")}</strong>
        )}
      </div>
      {session && sessionIndex >= 0 && model && (
        <span className="dml-header-timeline__count">
          {sessionIndex + 1}/{model.sessions.length}
        </span>
      )}
      <button
        type="button"
        aria-label={uiText("Tampilkan sesi berikutnya")}
        title={uiText("Sesi berikutnya")}
        disabled={!session || !model || model.sessions.length < 2}
        onClick={onNext}
      >
        →
      </button>
    </section>
  );
}
