"use client";
import { useMemo, useState } from "react";
import {
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Glyph, Sparkline, isOnTarget } from "@/features/repair/RepairDashboard";
import PicAiInsight from "@/features/pic-repair/PicAiInsight";
import CustomSelect from "@/components/shell/CustomSelect";
import DateRangePicker, { type DateRange } from "@/components/ui/DateRangePicker";
import {
  E2E_MONTHS,
  latestMonthIndex,
  monthlyTotals,
  totalAnnualTarget,
  type E2eStage,
  e2eStages,
} from "@/features/e2e-delivery/e2eDeliveryData";
import { setE2eActual, useE2eActuals, withE2eActuals } from "@/features/e2e-delivery/e2eKpiStore";

function formatDays(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

function segmentTone(stage: E2eStage): string {
  return stage.segment;
}

function E2eLineChart({ id, title, subtitle, actual, target }: {
  id: string;
  title: string;
  subtitle: string;
  actual: (number | null)[];
  target: (number | null)[];
}) {
  const data = E2E_MONTHS.map((month, index) => ({
    month,
    actual: actual[index] ?? null,
    target: target[index] ?? null,
  }));
  return (
    <article id={id} className="repair-panel wide">
      <div className="repair-card-head">
        <div><h2>{title}</h2><p>{subtitle}</p></div>
      </div>
      <div className="line-chart-wrap">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 18, right: 18, left: 6, bottom: 8 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="month" axisLine={false} tickLine={false} tickMargin={10} />
            <YAxis axisLine={false} tickLine={false} width={48} />
            <Tooltip formatter={(value) => (value === null || value === undefined ? "—" : `${formatDays(Number(value))} days`)} />
            <Legend wrapperStyle={{ paddingTop: 8, marginTop: 0 }} iconType="line" />
            <Line type="linear" dataKey="target" name="Target" stroke="var(--success)" strokeDasharray="5 5" dot={false} strokeWidth={2} connectNulls />
            <Line type="linear" dataKey="actual" name="Actual" stroke="var(--chart-1)" strokeWidth={2} dot connectNulls={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </article>
  );
}

function StageDetail({ stage }: { stage: E2eStage }) {
  return (
    <article className="repair-panel wide">
      <div className="repair-card-head">
        <div><h2>{stage.name}</h2><p>Stage reference and improvement direction.</p></div>
      </div>
      <div className="repair-table-scroll">
        <table className="repair-data-table pic-table pic-table-slim">
          <tbody>
            <tr><td><strong>Segment</strong></td><td>{stage.segment}</td></tr>
            <tr><td><strong>Owner</strong></td><td>{stage.owner}</td></tr>
            <tr><td><strong>Monitor</strong></td><td>{stage.monitor}</td></tr>
            <tr><td><strong>Standard</strong></td><td>{stage.standard}</td></tr>
            <tr>
              <td><strong>Source</strong></td>
              <td>
                {stage.sourceUrl ? (
                  <a href={stage.sourceUrl} target="_blank" rel="noopener noreferrer">{stage.source}</a>
                ) : stage.source}
              </td>
            </tr>
            <tr><td><strong>Improvement direction</strong></td><td>{stage.improvement}</td></tr>
          </tbody>
        </table>
      </div>
    </article>
  );
}

function SourcesPanel({ stages }: { stages: E2eStage[] }) {
  return (
    <article className="repair-panel wide">
      <div className="repair-card-head">
        <div><h2>Sources</h2><p>Data source link for each delivery stage.</p></div>
      </div>
      <div className="repair-table-scroll">
        <table className="repair-data-table pic-table">
          <thead><tr><th>Stage</th><th>Source</th><th>Link</th></tr></thead>
          <tbody>
            {stages.map((stage) => (
              <tr key={stage.id}>
                <td>{stage.name}</td>
                <td>{stage.source}</td>
                <td>
                  {stage.sourceUrl ? (
                    <a href={stage.sourceUrl} target="_blank" rel="noopener noreferrer">Open</a>
                  ) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </article>
  );
}

function E2eInputDialog({ onClose, onSave }: {
  onClose: () => void;
  onSave: (stageId: string, monthIndex: number, value: number) => void;
}) {
  const [tab, setTab] = useState<"manual" | "import">("manual");
  const [stageId, setStageId] = useState(e2eStages[0].id);
  const [monthIndex, setMonthIndex] = useState(String(Math.min(latestMonthIndex() + 1, E2E_MONTHS.length - 1)));
  const [actual, setActual] = useState("");
  const [error, setError] = useState("");

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (tab === "import") {
      onClose();
      return;
    }
    const value = Number(actual);
    if (actual.trim() === "" || !Number.isFinite(value) || value < 0) {
      setError("Actual harus berupa angka hari dan tidak boleh negatif.");
      return;
    }
    onSave(stageId, Number(monthIndex), value);
  };

  return (
    <div className="repair-modal-backdrop" onMouseDown={onClose}>
      <form className="repair-dialog" onMouseDown={(event) => event.stopPropagation()} onSubmit={submit}>
        <div className="repair-dialog-head">
          <div><h2>Input Data KPI</h2><p>Tambahkan data aktual untuk periode baru.</p></div>
          <button type="button" onClick={onClose}><Glyph name="close" /></button>
        </div>
        <div className="dialog-tabs">
          <button type="button" className={tab === "manual" ? "active" : ""} onClick={() => setTab("manual")}>Input Manual</button>
          <button type="button" className={tab === "import" ? "active" : ""} onClick={() => setTab("import")}>Import Excel</button>
        </div>
        {tab === "manual" ? (
          <div className="repair-form">
            <label>Pilih Tahap<CustomSelect value={stageId} options={e2eStages.map((stage) => ({ value: stage.id, label: stage.name }))} onChange={setStageId} /></label>
            <div className="form-grid">
              <label>Bulan<CustomSelect value={monthIndex} options={E2E_MONTHS.map((month, index) => ({ value: String(index), label: `${month} 2026` }))} onChange={setMonthIndex} /></label>
              <label>Actual (hari)<input type="number" step="0.01" min="0" value={actual} onChange={(event) => { setActual(event.target.value); setError(""); }} required /></label>
            </div>
            {error ? <p className="pic-form-hint bad-text">{error}</p> : null}
          </div>
        ) : (
          <div className="repair-dropzone">
            <Glyph name="upload" />
            <strong>Drop file Excel atau CSV di sini</strong>
            <span>.xlsx, .xls, atau .csv maksimal 10 MB</span>
            <input type="file" accept=".xlsx,.xls,.csv" />
            <div className="import-preview"><span>Preview akan tampil setelah file dipilih</span></div>
          </div>
        )}
        <div className="repair-dialog-actions">
          <button type="button" className="repair-outline" onClick={onClose}>Batal</button>
          <button className="repair-primary">{tab === "manual" ? "Simpan" : "Konfirmasi Import"}</button>
        </div>
      </form>
    </div>
  );
}

export default function PicE2eHome() {
  const actuals = useE2eActuals();
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);
  const [inputOpen, setInputOpen] = useState(false);
  const [toast, setToast] = useState(false);
  const [aiStage, setAiStage] = useState<E2eStage | null>(null);
  const [filterRange, setFilterRange] = useState<DateRange>({ start: new Date(2026, 9, 7), end: new Date(2026, 9, 7) });

  const liveStages = useMemo(() => withE2eActuals(actuals), [actuals]);
  const actualTotals = useMemo(() => monthlyTotals("actual", liveStages), [liveStages]);
  const targetTotals = useMemo(() => monthlyTotals("target", liveStages), [liveStages]);
  const latest = latestMonthIndex(liveStages);
  const totalActual = latest >= 0 ? actualTotals[latest] : null;
  const totalTarget = latest >= 0 ? targetTotals[latest] : null;
  const totalGood = totalActual !== null && totalTarget !== null ? isOnTarget(totalActual, totalTarget, "lower") : false;

  const selectedStage = liveStages.find((stage) => stage.id === selectedStageId) ?? null;

  const saveInput = (stageId: string, monthIndex: number, value: number) => {
    setE2eActual(stageId, monthIndex, value);
    setInputOpen(false);
    setToast(true);
    window.setTimeout(() => setToast(false), 2600);
  };

  return (
    <div className="pic-page">
      <div className="repair-header">
        <div>
          <div className="repair-eyebrow">MORNING MEETING • PIC AREA</div>
          <div className="repair-title-row">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Meeting Dashboard</h1>
          </div>
          <p>Full-chain delivery timeliness for the End-to-End Delivery area, measured in days.</p>
        </div>
        <div className="repair-actions">
          <DateRangePicker value={filterRange} onChange={setFilterRange} />
          <button className="repair-primary text-white font-bold" type="button" onClick={() => setInputOpen(true)}>+ Input Actual</button>
        </div>
      </div>

      <div className="repair-kpis pic-kpis">
        <article className="repair-kpi pic-kpi bg-white dark:bg-slate-900! border border-gray-200/80!">
          <div className="repair-kpi-top">
            <span>Total Lead Time</span>
            {totalActual !== null && totalTarget !== null ? (
              <span className={`repair-status ${totalGood ? "good" : "bad"}`}>{totalGood ? "On Target" : "Off Target"}</span>
            ) : <span className="repair-status">No Data</span>}
          </div>
          <strong>{formatDays(totalActual)} <small>days</small></strong>
          <p>Target: {formatDays(totalTarget)} days <b className={totalGood ? "good-text" : "bad-text"}>{totalGood ? "↓" : "↑"} {formatDays(totalActual !== null && totalTarget !== null ? Math.abs(totalActual - totalTarget) : null)}</b></p>
          <Sparkline success={totalGood} />
          <p>Target 2026: {formatDays(totalAnnualTarget)} days</p>
        </article>

        {liveStages.map((stage) => {
          const actual = latest >= 0 ? stage.actualByMonth[latest] : null;
          const target = latest >= 0 ? stage.targetByMonth[latest] : null;
          const hasData = actual !== null && target !== null;
          const good = hasData ? isOnTarget(actual as number, target as number, "lower") : false;
          const active = selectedStageId === stage.id;
          return (
            <article
              className="repair-kpi pic-kpi bg-white dark:bg-slate-900! border border-gray-200/80!"
              key={stage.id}
              style={active ? { borderColor: "var(--accent-1)", cursor: "pointer" } : { cursor: "pointer" }}
              onClick={() => setSelectedStageId(active ? null : stage.id)}
            >
              <div className="repair-kpi-top">
                <span>{stage.name}</span>
                {hasData ? (
                  <span className={`repair-status ${good ? "good" : "bad"}`}>{good ? "On Target" : "Off Target"}</span>
                ) : <span className="repair-status">No Data</span>}
              </div>
              <strong>{formatDays(actual)} <small>days</small></strong>
              <p>Target: {formatDays(target)} days <b className={good ? "good-text" : "bad-text"}>{hasData ? (good ? "↓" : "↑") : ""} {hasData ? formatDays(Math.abs((actual as number) - (target as number))) : ""}</b></p>
              <Sparkline success={!hasData || good} />
              <span className="pic-factor">{segmentTone(stage)}</span>
              <div className="pic-kpi-actions">
                <button type="button" className="repair-outline pic-mini" onClick={(event) => { event.stopPropagation(); setSelectedStageId(active ? null : stage.id); }}>{active ? "Hide Trend" : "View Trend"}</button>
                {hasData && !good ? (
                  <button type="button" className="pic-ai-btn" onClick={(event) => { event.stopPropagation(); setAiStage(stage); }}>Ask AI</button>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>

      <div className="repair-charts">
        {selectedStage ? (
          <E2eLineChart
            id={`e2e-stage-${selectedStage.id}`}
            title={selectedStage.name}
            subtitle="Actual versus monthly target, 2026."
            actual={selectedStage.actualByMonth}
            target={selectedStage.targetByMonth}
          />
        ) : (
          <E2eLineChart
            id="e2e-total"
            title="Total Lead Time"
            subtitle="Stacked total actual versus monthly target, 2026."
            actual={actualTotals}
            target={targetTotals}
          />
        )}
        {selectedStage ? <StageDetail stage={selectedStage} /> : <SourcesPanel stages={liveStages} />}
      </div>

      {selectedStage ? <SourcesPanel stages={liveStages} /> : null}

      {aiStage ? (
        <PicAiInsight
          metricName={aiStage.name}
          actualLabel={`${formatDays(latest >= 0 ? aiStage.actualByMonth[latest] : null)} days`}
          targetLabel={`${formatDays(latest >= 0 ? aiStage.targetByMonth[latest] : null)} days`}
          gapLabel={formatDays(latest >= 0 && aiStage.actualByMonth[latest] !== null ? Math.abs((aiStage.actualByMonth[latest] as number) - (aiStage.targetByMonth[latest] as number)) : null)}
          direction="lower"
          onClose={() => setAiStage(null)}
        />
      ) : null}
      {inputOpen ? <E2eInputDialog onClose={() => setInputOpen(false)} onSave={saveInput} /> : null}
      {toast ? <div className="repair-toast"><span>✓</span>Data berhasil disimpan</div> : null}
    </div>
  );
}
