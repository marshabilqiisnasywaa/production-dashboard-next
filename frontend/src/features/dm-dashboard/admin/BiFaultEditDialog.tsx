"use client";
import { useUiText } from "@/locales/useUiText";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { biFaultApi, type DmBiFaultPatch } from "../api";
import { CategoryPathSelect, useCategoryOptions } from "../categoryPath";
import type { BiRow } from "../masalah/biRows";
import "./DmGroupDialog.css";
import "./BiFaultEditDialog.css";

type TextField = "dm_area" | "fault_describe" | "ques_name" | "solution_name" | "pending_memo";

const FIELDS: {
  key: TextField;
  patch: keyof DmBiFaultPatch;
  label: string;
  multiline: boolean;
  max: number;
  read: (row: BiRow) => string | null;
}[] = [
  { key: "dm_area", patch: "dmArea", label: "Area DM", multiline: false, max: 32, read: (row) => row.dmArea },
  { key: "fault_describe", patch: "faultDescribe", label: "Deskripsi masalah", multiline: true, max: 2000, read: (row) => row.describe },
  { key: "ques_name", patch: "quesName", label: "Nama pertanyaan", multiline: true, max: 2000, read: (row) => row.question },
  { key: "solution_name", patch: "solutionName", label: "Penyebab", multiline: true, max: 2000, read: (row) => row.cause },
  { key: "pending_memo", patch: "pendingMemo", label: "Solusi", multiline: true, max: 2000, read: (row) => row.solution },
];

const sameCodes = (a: string[], b: string[]) => a.length === b.length && a.every((code, index) => code === b[index]);

export default function BiFaultEditDialog({
  row,
  onClose,
  onSaved,
}: {
  row: BiRow;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { text: uiText } = useUiText();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const initial = Object.fromEntries(FIELDS.map((field) => [field.key, field.read(row) ?? ""])) as Record<TextField, string>;
  const [drafts, setDrafts] = useState<Record<TextField, string>>(initial);
  const [accepted, setAccepted] = useState<Set<TextField>>(new Set());
  const [codes, setCodes] = useState<string[]>(row.categoryCodes ?? []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { options, failed, reload } = useCategoryOptions();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  const biValue = (field: (typeof FIELDS)[number]) =>
    row.edited.includes(field.key) ? (row.biValues[field.key] ?? "") : (field.read(row) ?? "");

  const buildPatch = () => {
    const patch: DmBiFaultPatch = {};
    for (const field of FIELDS) {
      const changed = drafts[field.key].trim() !== initial[field.key].trim();
      if (changed || accepted.has(field.key)) (patch as Record<string, unknown>)[field.patch] = drafts[field.key];
    }
    if (!sameCodes(codes, row.categoryCodes ?? [])) patch.categoryCodes = codes;
    return patch;
  };

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const patch = buildPatch();
    if (Object.keys(patch).length === 0) {
      onClose();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await biFaultApi.update(row.faultCode, patch);
      onSaved();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Perubahan gagal disimpan.");
      setSaving(false);
    }
  }

  async function resetAll() {
    setSaving(true);
    setError(null);
    try {
      await biFaultApi.reset(row.faultCode);
      onSaved();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Edit gagal dikembalikan.");
      setSaving(false);
    }
  }

  return createPortal(
    <dialog
      ref={dialogRef}
      className="dm-dialog"
      aria-labelledby="bi-edit-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <div className="dm-dialog-card bi-edit-card">
        <header className="dm-dialog-head">
          <div>
            <h2 id="bi-edit-title" className="dm-dialog-title">
              {uiText("Edit tiket BI")}
            </h2>
            <p className="bi-edit-sub">
              {row.faultCode} · {row.line ?? "–"} · {row.date ?? "–"} {row.time ?? ""}
            </p>
          </div>
          <button type="button" className="dm-dialog-close" onClick={onClose} aria-label={uiText("Tutup")}>
            <X size={18} strokeWidth={1.8} />
          </button>
        </header>

        <p className="bi-edit-note">
          {uiText("Edit hanya tersimpan di web ini. Status, tanggal, line, dan PIC tetap dari BI.")}
        </p>

        <form className="dm-dialog-form" onSubmit={save}>
          {FIELDS.map((field) => {
            const edited = row.edited.includes(field.key);
            const changed = row.biChanged.includes(field.key);
            const original = biValue(field);
            const id = `bi-edit-${field.key}`;
            return (
              <div className="dm-dialog-field" key={field.key}>
                <label htmlFor={id} className="dm-dialog-label">
                  {uiText(field.label)}
                  {edited && <span className="bi-edit-tag">{uiText("Diedit")}</span>}
                </label>
                {field.multiline ? (
                  <textarea
                    id={id}
                    className="dm-dialog-textarea"
                    rows={3}
                    maxLength={field.max}
                    value={drafts[field.key]}
                    onChange={(event) => setDrafts({ ...drafts, [field.key]: event.target.value })}
                  />
                ) : (
                  <input
                    id={id}
                    type="text"
                    className="dm-dialog-input"
                    maxLength={field.max}
                    value={drafts[field.key]}
                    onChange={(event) => setDrafts({ ...drafts, [field.key]: event.target.value })}
                  />
                )}
                {changed && !accepted.has(field.key) && (
                  <div className="bi-edit-warn" role="alert">
                    <span>
                      {uiText("BI berubah sejak diedit. Nilai BI sekarang:")} <strong>{original || "–"}</strong>
                    </span>
                    <span className="bi-edit-warn-actions">
                      <button type="button" onClick={() => setDrafts({ ...drafts, [field.key]: original })}>
                        {uiText("Pakai nilai BI")}
                      </button>
                      <button type="button" onClick={() => setAccepted(new Set(accepted).add(field.key))}>
                        {uiText("Tetap pakai edit saya")}
                      </button>
                    </span>
                  </div>
                )}
                {edited && !changed && (
                  <div className="bi-edit-orig">
                    <span>
                      {uiText("Nilai BI:")} {original || "–"}
                    </span>
                    {drafts[field.key].trim() !== original.trim() && (
                      <button type="button" onClick={() => setDrafts({ ...drafts, [field.key]: original })}>
                        {uiText("Kembalikan ke BI")}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          <div className="dm-dialog-field">
            <span className="dm-dialog-label">
              {uiText("Kategori masalah")}
              {row.edited.includes("category_codes") && <span className="bi-edit-tag">{uiText("Diedit")}</span>}
            </span>
            {row.categories.length > 0 && (
              <div className="bi-edit-orig">
                <span>
                  {uiText("Dari BI:")} {row.categories.join(" · ")}
                </span>
              </div>
            )}
            {failed && (
              <p className="dm-dialog-error" role="alert">
                {uiText("Kategori masalah gagal dimuat.")}{" "}
                <button type="button" className="bi-edit-link" onClick={reload}>
                  {uiText("Coba lagi")}
                </button>
              </p>
            )}
            <CategoryPathSelect
              id="bi-edit-category"
              value={codes}
              options={options}
              invalid={false}
              className="bi-edit-cats"
              selectClassName="dm-dialog-input"
              renderField={(label, htmlFor, control) => (
                <div className="bi-edit-cat">
                  <label htmlFor={htmlFor} className="bi-edit-cat-label">
                    {label}
                  </label>
                  {control}
                </div>
              )}
              onChange={setCodes}
            />
          </div>

          {error ? (
            <p className="dm-dialog-error" role="alert">
              {uiText(error)}
            </p>
          ) : null}

          <footer className="dm-dialog-foot bi-edit-foot">
            {row.edited.length > 0 && (
              <button type="button" className="dm-dialog-btn is-outline bi-edit-reset" onClick={resetAll} disabled={saving}>
                {uiText("Kembalikan semua ke BI")}
              </button>
            )}
            <button type="button" className="dm-dialog-btn is-outline" onClick={onClose} disabled={saving}>
              {uiText("Batal")}
            </button>
            <button type="submit" className="dm-dialog-btn is-primary" disabled={saving}>
              {saving ? uiText("Menyimpan...") : uiText("Simpan")}
            </button>
          </footer>
        </form>
      </div>
    </dialog>,
    document.body
  );
}
