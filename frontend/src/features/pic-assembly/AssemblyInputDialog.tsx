"use client";
import { useState, type ChangeEvent } from "react";
import { Glyph } from "@/features/repair/RepairDashboard";
import CustomSelect from "@/components/shell/CustomSelect";
import { diffOf, rateOf, type AssemblyKpi } from "@/features/pic-assembly/assemblyDailyData";
import { importDaily, upsertDaily } from "@/features/pic-assembly/assemblyDailyStore";

type AssemblyInputDialogProps = {
  initialKpi?: AssemblyKpi;
  initialDate?: string;
  initialPlan?: number | null;
  initialActual?: number | null;
  initialLinePlan?: number | null;
  initialLineActual?: number | null;
  onClose: () => void;
  onSaved: (message: string) => void;
};

type ImportRow = { date: string; plan: number; actual: number };

function formatDiff(value: number | null): string {
  if (value === null) return "—";
  const rounded = Math.round(value);
  return `${rounded > 0 ? "+" : ""}${rounded.toLocaleString("en-US")}`;
}

const kpiOptions = [
  { value: "assembly", label: "Assembly" },
  { value: "packaging", label: "Packaging" },
];

export default function AssemblyInputDialog({
  initialKpi = "assembly",
  initialDate = "",
  initialPlan = null,
  initialActual = null,
  initialLinePlan = null,
  initialLineActual = null,
  onClose,
  onSaved,
}: AssemblyInputDialogProps) {
  const [tab, setTab] = useState<"manual" | "import">("manual");
  const [kpi, setKpi] = useState<AssemblyKpi>(initialKpi);
  const [date, setDate] = useState(initialDate);
  const [plan, setPlan] = useState(initialPlan === null ? "" : String(initialPlan));
  const [actual, setActual] = useState(initialActual === null ? "" : String(initialActual));
  const [error, setError] = useState("");
  const [importRows, setImportRows] = useState<ImportRow[]>([]);
  const [importInvalid, setImportInvalid] = useState(0);
  const [importMessage, setImportMessage] = useState("");
  const [importError, setImportError] = useState("");

  const parsedPlan = plan.trim() === "" ? null : Number(plan);
  const parsedActual = actual.trim() === "" ? null : Number(actual);
  const safePlan = parsedPlan !== null && Number.isFinite(parsedPlan) ? parsedPlan : null;
  const safeActual = parsedActual !== null && Number.isFinite(parsedActual) ? parsedActual : null;
  const previewRate = rateOf(safePlan, safeActual);
  const previewDiff = diffOf(safePlan, safeActual);
  const lineTotalDiffers =
    initialLinePlan !== null &&
    initialLinePlan !== undefined &&
    (safePlan !== initialLinePlan || safeActual !== initialLineActual);

  const saveManual = () => {
    if (!date) {
      setError("Tanggal wajib diisi.");
      return;
    }
    if (!plan.trim() || parsedPlan === null || !Number.isFinite(parsedPlan) || parsedPlan < 0) {
      setError("Plan wajib angka >= 0.");
      return;
    }
    if (!actual.trim() || parsedActual === null || !Number.isFinite(parsedActual) || parsedActual < 0) {
      setError("Hasil wajib angka >= 0.");
      return;
    }
    upsertDaily(kpi, date, { plan: parsedPlan, actual: parsedActual });
    onSaved("Data berhasil disimpan");
  };

  const confirmImport = () => {
    if (importRows.length === 0) {
      setImportError("Belum ada baris valid untuk diimpor.");
      return;
    }
    importDaily(kpi, importRows);
    onSaved(`${importRows.length} baris diimpor`);
  };

  const onFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImportRows([]);
    setImportInvalid(0);
    setImportMessage("");
    setImportError("");
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setImportMessage("Ekspor ke CSV terlebih dahulu");
      return;
    }
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
    if (lines.length === 0) {
      setImportMessage("File kosong.");
      return;
    }
    const header = lines[0].split(",").map((cell) => cell.trim().toLowerCase());
    const dateIndex = header.indexOf("date");
    const planIndex = header.indexOf("plan");
    const actualIndex = header.indexOf("actual");
    if (dateIndex < 0 || planIndex < 0 || actualIndex < 0) {
      setImportMessage("Header harus date,plan,actual.");
      return;
    }
    const valid: ImportRow[] = [];
    let invalid = 0;
    for (const line of lines.slice(1)) {
      const cells = line.split(",");
      const rowDate = cells[dateIndex]?.trim() ?? "";
      const rowPlan = Number(cells[planIndex]?.trim());
      const rowActual = Number(cells[actualIndex]?.trim());
      if (
        /^\d{4}-\d{2}-\d{2}$/.test(rowDate) &&
        Number.isFinite(rowPlan) &&
        Number.isFinite(rowActual) &&
        rowPlan >= 0 &&
        rowActual >= 0
      ) {
        valid.push({ date: rowDate, plan: rowPlan, actual: rowActual });
      } else {
        invalid += 1;
      }
    }
    setImportRows(valid);
    setImportInvalid(invalid);
    if (valid.length === 0) setImportMessage("Tidak ada baris valid pada file.");
  };

  return (
    <div className="repair-modal-backdrop" onMouseDown={onClose}>
      <form
        className="repair-dialog"
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          if (tab === "manual") saveManual();
          else confirmImport();
        }}
      >
        <div className="repair-dialog-head">
          <div>
            <h2>Input Data KPI</h2>
            <p>Tambahkan plan dan hasil harian untuk periode baru.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup">
            <Glyph name="close" />
          </button>
        </div>
        <div className="dialog-tabs">
          <button type="button" className={tab === "manual" ? "active" : ""} onClick={() => setTab("manual")}>
            Input Manual
          </button>
          <button type="button" className={tab === "import" ? "active" : ""} onClick={() => setTab("import")}>
            Import Excel
          </button>
        </div>
        {tab === "manual" ? (
          <div className="repair-form">
            <label>
              KPI
              <CustomSelect value={kpi} options={kpiOptions} onChange={(next) => setKpi(next as AssemblyKpi)} />
            </label>
            <div className="form-grid">
              <label>
                Date
                <input type="date" name="date" value={date} onChange={(event) => setDate(event.target.value)} required />
              </label>
              <label>
                Plan
                <input
                  type="number"
                  name="plan"
                  min={0}
                  step={1}
                  value={plan}
                  onChange={(event) => setPlan(event.target.value)}
                  required
                />
              </label>
              <label>
                Hasil
                <input
                  type="number"
                  name="actual"
                  min={0}
                  step={1}
                  value={actual}
                  onChange={(event) => setActual(event.target.value)}
                  required
                />
              </label>
            </div>
            <p className="pic-form-hint">
              Rate: {previewRate === null ? "—" : `${previewRate.toFixed(2)}%`} • Selisih: {formatDiff(previewDiff)}
            </p>
            {lineTotalDiffers && (
              <p className="pic-form-hint">
                Catatan: total manual berbeda dari jumlah line (Plan line {initialLinePlan?.toLocaleString("en-US")} • Hasil line{" "}
                {initialLineActual?.toLocaleString("en-US")}). Detail line tetap dipertahankan.
              </p>
            )}
            {error && <p className="pic-form-hint" style={{ color: "var(--danger)" }}>{error}</p>}
          </div>
        ) : (
          <div className="repair-form">
            <label>
              KPI
              <CustomSelect value={kpi} options={kpiOptions} onChange={(next) => setKpi(next as AssemblyKpi)} />
            </label>
            <div className="repair-dropzone">
              <Glyph name="upload" />
              <strong>Drop file CSV di sini</strong>
              <span>Format: date,plan,actual (yyyy-mm-dd)</span>
              <input type="file" accept=".csv,.xlsx,.xls" onChange={onFileChange} />
              <div className="import-preview">
                <span>{importRows.length} baris valid</span>
                {importInvalid > 0 && <span>{importInvalid} baris tidak valid</span>}
              </div>
            </div>
            {importMessage && <p className="pic-form-hint">{importMessage}</p>}
            {importError && <p className="pic-form-hint" style={{ color: "var(--danger)" }}>{importError}</p>}
          </div>
        )}
        <div className="repair-dialog-actions">
          <button type="button" className="repair-outline" onClick={onClose}>
            Batal
          </button>
          <button className="repair-primary" type="submit">
            {tab === "manual" ? "Simpan" : "Konfirmasi Import"}
          </button>
        </div>
      </form>
    </div>
  );
}
