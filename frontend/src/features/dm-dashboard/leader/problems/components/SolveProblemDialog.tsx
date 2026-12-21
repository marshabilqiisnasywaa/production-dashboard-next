"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { useUiText } from "@/locales/useUiText";
import type { DmProblemResolution } from "../../../api";
import { formatDue } from "../../meeting/utils";
import type { ProblemRow } from "../types";
import { formatDuration, minutesBetween, toLocalInputValue } from "../utils";
import "./solve-problem-dialog.css";

const FUTURE_TOLERANCE_MS = 5 * 60_000;

type Field = "cause" | "solution" | "resolvedAt";

export default function SolveProblemDialog({
  problem,
  onClose,
  onSubmit,
}: {
  problem: ProblemRow | null;
  onClose: () => void;
  onSubmit: (id: string, resolution: DmProblemResolution) => Promise<void>;
}) {
  const { text: uiText, locale: uiLocale } = useUiText();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const causeRef = useRef<HTMLTextAreaElement | null>(null);
  const solutionRef = useRef<HTMLTextAreaElement | null>(null);
  const baseId = useId();
  const [cause, setCause] = useState("");
  const [solution, setSolution] = useState("");
  const [resolvedAt, setResolvedAt] = useState("");
  const [maxTime, setMaxTime] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!problem) {
      if (dialog.open) dialog.close();
      return;
    }
    const now = toLocalInputValue(new Date());
    setCause(problem.cause ?? "");
    setSolution(problem.solution ?? "");
    setResolvedAt(now);
    setMaxTime(now);
    setShowErrors(false);
    setServerError(null);
    if (!dialog.open) dialog.showModal();
    const firstEmpty = !problem.cause?.trim() ? causeRef.current : !problem.solution?.trim() ? solutionRef.current : causeRef.current;
    firstEmpty?.focus();
  }, [problem]);

  if (!problem) return <dialog ref={dialogRef} className="dml-pb-solve-dialog" />;

  const occurredAt = problem.occurredAt ?? null;
  const minutes = minutesBetween(occurredAt, resolvedAt);
  const resolvedTime = resolvedAt ? new Date(resolvedAt).getTime() : NaN;

  const errors: Partial<Record<Field, string>> = {};
  if (!cause.trim()) errors.cause = "Penyebab wajib diisi.";
  if (!solution.trim()) errors.solution = "Solusi wajib diisi.";
  if (!resolvedAt || Number.isNaN(resolvedTime)) errors.resolvedAt = "Waktu selesai wajib diisi.";
  else if (minutes !== null && minutes < 0) errors.resolvedAt = "Waktu selesai tidak boleh lebih awal dari jam terjadi.";
  else if (resolvedTime > Date.now() + FUTURE_TOLERANCE_MS) errors.resolvedAt = "Waktu selesai tidak boleh melewati waktu sekarang.";

  const visible = (field: Field) =>
    showErrors || (field === "resolvedAt" && errors.resolvedAt !== "Waktu selesai wajib diisi.") ? errors[field] : undefined;

  const close = () => {
    if (!saving) onClose();
  };

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!problem || saving) return;
    setShowErrors(true);
    setServerError(null);
    if (Object.keys(errors).length > 0) {
      if (errors.cause) causeRef.current?.focus();
      else if (errors.solution) solutionRef.current?.focus();
      return;
    }
    setSaving(true);
    try {
      await onSubmit(problem.id, { cause: cause.trim(), solution: solution.trim(), resolvedAt });
      onClose();
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Status masalah gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  const durationText = minutes !== null && minutes >= 0 ? formatDuration(minutes, uiLocale) : null;
  const fieldId = (field: Field) => `${baseId}-${field}`;
  const errorId = (field: Field) => `${baseId}-${field}-error`;

  return (
    <dialog
      ref={dialogRef}
      className="dml-pb-solve-dialog"
      aria-labelledby={`${baseId}-title`}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="dml-pb-solve-head">
          <h2 id={`${baseId}-title`}>{uiText("Tandai masalah selesai")}</h2>
          <button type="button" aria-label={uiText("Tutup")} onClick={close} disabled={saving}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <p className="dml-pb-solve-problem">{problem.problem || "-"}</p>
        <p className="dml-pb-solve-occurred">
          {uiText("Jam terjadi")}: <strong>{occurredAt ? formatDue(occurredAt, uiLocale) : uiText("tidak tercatat")}</strong>
        </p>

        <div className="dml-pb-solve-field">
          <label htmlFor={fieldId("cause")}>{uiText("Penyebab")}</label>
          <textarea
            id={fieldId("cause")}
            ref={causeRef}
            rows={3}
            maxLength={2000}
            value={cause}
            disabled={saving}
            aria-invalid={Boolean(visible("cause"))}
            aria-describedby={visible("cause") ? errorId("cause") : undefined}
            onChange={(event) => setCause(event.target.value)}
          />
          {visible("cause") && <span id={errorId("cause")} className="dml-pb-solve-error">{uiText(visible("cause")!)}</span>}
        </div>

        <div className="dml-pb-solve-field">
          <label htmlFor={fieldId("solution")}>{uiText("Solusi")}</label>
          <textarea
            id={fieldId("solution")}
            ref={solutionRef}
            rows={3}
            maxLength={2000}
            value={solution}
            disabled={saving}
            aria-invalid={Boolean(visible("solution"))}
            aria-describedby={visible("solution") ? errorId("solution") : undefined}
            onChange={(event) => setSolution(event.target.value)}
          />
          {visible("solution") && <span id={errorId("solution")} className="dml-pb-solve-error">{uiText(visible("solution")!)}</span>}
        </div>

        <div className="dml-pb-solve-field">
          <label htmlFor={fieldId("resolvedAt")}>{uiText("Waktu selesai")}</label>
          <input
            id={fieldId("resolvedAt")}
            type="datetime-local"
            value={resolvedAt}
            min={occurredAt ? occurredAt.slice(0, 16) : undefined}
            max={maxTime || undefined}
            disabled={saving}
            aria-invalid={Boolean(visible("resolvedAt"))}
            aria-describedby={visible("resolvedAt") ? errorId("resolvedAt") : `${baseId}-duration`}
            onChange={(event) => setResolvedAt(event.target.value)}
          />
          {visible("resolvedAt") ? (
            <span id={errorId("resolvedAt")} className="dml-pb-solve-error">{uiText(visible("resolvedAt")!)}</span>
          ) : (
            <span id={`${baseId}-duration`} className="dml-pb-solve-duration" aria-live="polite">
              {durationText
                ? uiText("Lama masalah: {{v0}}", { v0: durationText })
                : uiText("Lama masalah tidak bisa dihitung karena jam terjadi tidak tercatat.")}
            </span>
          )}
        </div>

        {serverError && <p className="dml-pb-solve-error dml-pb-solve-server" role="alert">{uiText(serverError)}</p>}

        <div className="dml-pb-solve-actions">
          <button type="button" className="dml-pb-solve-cancel" onClick={close} disabled={saving}>
            {uiText("Batal")}
          </button>
          <button type="submit" className="dml-pb-solve-submit" disabled={saving}>
            {saving ? uiText("Menyimpan...") : uiText("Tandai selesai")}
          </button>
        </div>
      </form>
    </dialog>
  );
}
