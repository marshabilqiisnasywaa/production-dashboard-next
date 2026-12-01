"use client";
import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Sparkline } from "@/features/repair/RepairDashboard";
import ChartTooltip from "@/components/shell/ChartTooltip";
import PicAiInsight from "@/features/pic-repair/PicAiInsight";
import DateRangePicker, { toIso, type DateRange } from "@/components/ui/DateRangePicker";
import { ASSEMBLY_PIC_NAME, useAssemblyPic } from "@/features/pic-assembly/AssemblyPicContext";
import { useAssemblyDaily } from "@/features/pic-assembly/assemblyDailyStore";
import {
  RATE_THRESHOLD,
  buildSeedEntries,
  diffOf,
  rateOf,
  sourceFiles,
  sumRange,
  type AssemblyKpi,
} from "@/features/pic-assembly/assemblyDailyData";
import AssemblyDailyTable from "@/features/pic-assembly/AssemblyDailyTable";
import AssemblyLineDetail from "@/features/pic-assembly/AssemblyLineDetail";
import AssemblyInputDialog from "@/features/pic-assembly/AssemblyInputDialog";

type DialogSeed = {
  kpi: AssemblyKpi;
  date: string;
  plan: number | null;
  actual: number | null;
  linePlan?: number | null;
  lineActual?: number | null;
};

type AiCard = { name: string; actualLabel: string; targetLabel: string; gapLabel: string };

type HomeCard = {
  id: string;
  name: string;
  display: string;
  unit: string;
  helper: string;
  status: "On Target" | "Off Target" | null;
  success: boolean;
  ai: AiCard | null;
};

function defaultRange(): DateRange {
  const assemblyEntries = buildSeedEntries().filter((entry) => entry.kpi === "assembly" && entry.plan !== null);
  const last = assemblyEntries.reduce((max, entry) => (entry.date > max ? entry.date : max), assemblyEntries[0]?.date ?? "2026-11-10");
  const [year, month, day] = last.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return { start: date, end: date };
}

function formatNumber(value: number | null): string {
  return value === null ? "—" : value.toLocaleString("en-US");
}

function formatDiff(value: number | null): string {
  if (value === null) return "—";
  const rounded = Math.round(value);
  return `${rounded > 0 ? "+" : ""}${rounded.toLocaleString("en-US")}`;
}

function formatDateLabel(date: Date): string {
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default function PicAssemblyHome() {
  const entries = useAssemblyDaily();
  const { records, addRecord } = useAssemblyPic();
  const [range, setRange] = useState<DateRange>(defaultRange);
  const [activeKpi, setActiveKpi] = useState<AssemblyKpi>("assembly");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogSeed | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [aiCard, setAiCard] = useState<AiCard | null>(null);

  const startIso = toIso(range.start);
  const endIso = toIso(range.end);
  const month = range.end;
  const monthStart = new Date(month.getFullYear(), month.getMonth(), 1);
  const monthPrefix = toIso(monthStart).slice(0, 7);
  const monthLabel = month.toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  const assembly = useMemo(() => sumRange(entries, "assembly", startIso, endIso), [entries, startIso, endIso]);
  const packaging = useMemo(() => sumRange(entries, "packaging", startIso, endIso), [entries, startIso, endIso]);
  const mtd = useMemo(() => sumRange(entries, "assembly", toIso(monthStart), toIso(month)), [entries, monthStart, month]);

  const assemblyGood = assembly.rate !== null && assembly.rate >= RATE_THRESHOLD;
  const packagingGood = packaging.rate !== null && packaging.rate >= RATE_THRESHOLD;
  const assemblyHasData = assembly.days > 0;
  const packagingHasData = packaging.days > 0;

  const cards = useMemo<HomeCard[]>(() => {
    const assemblyRateLabel = assembly.rate === null ? "—" : `${assembly.rate.toFixed(2)}%`;
    const packagingRateLabel = packaging.rate === null ? "—" : `${packaging.rate.toFixed(2)}%`;
    return [
      {
        id: "assembly-plan",
        name: "Assembly Plan",
        display: assemblyHasData ? formatNumber(assembly.plan) : "—",
        unit: "units",
        helper: "Plan",
        status: null,
        success: true,
        ai: null,
      },
      {
        id: "assembly-actual",
        name: "Assembly Actual",
        display: assemblyHasData ? formatNumber(assembly.actual) : "—",
        unit: "units",
        helper: assemblyHasData ? `Selisih ${formatDiff(assembly.diff)} units` : "Belum ada data",
        status: assemblyHasData ? (assemblyGood ? "On Target" : "Off Target") : null,
        success: assemblyHasData ? assemblyGood : true,
        ai:
          assemblyHasData && !assemblyGood
            ? {
                name: "Assembly Actual",
                actualLabel: `${formatNumber(assembly.actual)} units`,
                targetLabel: `${formatNumber(assembly.plan)} units (plan)`,
                gapLabel: `${formatDiff(assembly.diff)} units`,
              }
            : null,
      },
      {
        id: "rate",
        name: "Achievement Rate",
        display: assemblyRateLabel,
        unit: "",
        helper: `Threshold ${RATE_THRESHOLD.toFixed(2)}%`,
        status: assembly.rate === null ? null : assemblyGood ? "On Target" : "Off Target",
        success: assembly.rate === null ? true : assemblyGood,
        ai:
          assembly.rate !== null && !assemblyGood
            ? {
                name: "Achievement Rate",
                actualLabel: assemblyRateLabel,
                targetLabel: `${RATE_THRESHOLD.toFixed(2)}%`,
                gapLabel: `${Math.abs(assembly.rate - RATE_THRESHOLD).toFixed(2)}%`,
              }
            : null,
      },
      {
        id: "packaging-plan",
        name: "Packaging Plan",
        display: packagingHasData ? formatNumber(packaging.plan) : "—",
        unit: "units",
        helper: "Plan",
        status: null,
        success: true,
        ai: null,
      },
      {
        id: "fg-actual",
        name: "FG Actual",
        display: packagingHasData ? formatNumber(packaging.actual) : "—",
        unit: "units",
        helper: packagingHasData ? `Selisih ${formatDiff(packaging.diff)} units` : "Belum ada data. Input lewat Input Data atau import CSV",
        status: packaging.rate === null ? null : packagingGood ? "On Target" : "Off Target",
        success: packaging.rate === null ? true : packagingGood,
        ai:
          packaging.rate !== null && !packagingGood
            ? {
                name: "FG Actual",
                actualLabel: `${formatNumber(packaging.actual)} units`,
                targetLabel: `${formatNumber(packaging.plan)} units (plan)`,
                gapLabel: `${formatDiff(packaging.diff)} units`,
              }
            : null,
      },
    ];
  }, [assembly, packaging, assemblyHasData, packagingHasData, assemblyGood, packagingGood]);

  const monthHasData = entries.some((entry) => entry.kpi === activeKpi && entry.date.startsWith(monthPrefix));
  const selectedEntry = selectedDay
    ? entries.find((entry) => entry.kpi === activeKpi && entry.date === selectedDay) ?? null
    : null;

  const chartData = useMemo(() => {
    const year = month.getFullYear();
    const monthIndex = month.getMonth();
    const total = new Date(year, monthIndex + 1, 0).getDate();
    return Array.from({ length: total }, (_, index) => {
      const date = new Date(year, monthIndex, index + 1);
      const iso = toIso(date);
      const entry = entries.find((item) => item.kpi === activeKpi && item.date === iso);
      return {
        day: String(index + 1),
        plan: entry?.plan ?? null,
        actual: entry?.actual ?? null,
        rate: entry ? rateOf(entry.plan, entry.actual) : null,
      };
    }).filter((row) => row.plan !== null || row.actual !== null);
  }, [entries, activeKpi, month]);

  const rateData = chartData.filter((row) => row.rate !== null).map((row) => ({ day: row.day, rate: row.rate }));

  useEffect(() => {
    setSelectedDay(null);
  }, [activeKpi, monthPrefix]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2800);
  };

  const openNewInput = () => {
    setDialog({ kpi: activeKpi, date: toIso(range.end), plan: null, actual: null });
  };

  const openEditInput = (date: string) => {
    const entry = entries.find((item) => item.kpi === activeKpi && item.date === date);
    const linePlan = entry && entry.lines.length > 0 ? entry.lines.reduce((sum, line) => sum + line.plan, 0) : null;
    const lineActual = entry && entry.lines.length > 0 ? entry.lines.reduce((sum, line) => sum + line.actual, 0) : null;
    setDialog({ kpi: activeKpi, date, plan: entry?.plan ?? null, actual: entry?.actual ?? null, linePlan, lineActual });
  };

  const onSaved = (message: string) => {
    setDialog(null);
    showToast(message);
  };

  const onCatatAbnormality = (date: string) => {
    const entry = entries.find((item) => item.kpi === "assembly" && item.date === date);
    if (!entry || entry.plan === null || entry.actual === null) return;
    const rate = rateOf(entry.plan, entry.actual);
    const diff = diffOf(entry.plan, entry.actual);
    if (rate === null || diff === null) return;
    if (records.some((record) => record.problem.startsWith(`[${date}]`))) {
      showToast("Abnormality untuk tanggal ini sudah tercatat.");
      return;
    }
    const dueDate = new Date(`${date}T00:00:00`);
    dueDate.setDate(dueDate.getDate() + 2);
    // Sementara: abnormality ditautkan ke baris tabel lewat tag [yyyy-mm-dd] pada problem, sampai backend punya kunci relasi kpi + tanggal.
    addRecord({
      date: new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
      area: "Main Assembly Line (PS01 - PS07)",
      sqcdip: "Productivity",
      factor: "Method",
      problem: `[${date}] Assembly output below plan: ${entry.actual}/${entry.plan} (${rate.toFixed(2)}%)`,
      reason: "-",
      impact: `${diff} units vs plan`,
      countermeasure: "-",
      pic: ASSEMBLY_PIC_NAME,
      dueDate: toIso(dueDate),
      status: "Open",
      evidence: "-",
    });
    showToast("Abnormality dicatat. Lengkapi di menu Abnormality.");
  };

  return (
    <div className="pic-page">
      <div className="repair-header">
        <div>
          <div className="repair-eyebrow">MORNING MEETING • PIC AREA</div>
          <div className="repair-title-row">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Meeting Dashboard</h1>
          </div>
          <p>Daily plan vs hasil untuk area Assembly dan Packaging.</p>
        </div>
        <div className="repair-actions">
          <DateRangePicker value={range} onChange={setRange} />
          <button className="repair-primary text-white font-bold" type="button" onClick={openNewInput}>
            + Input Data
          </button>
        </div>
      </div>

      <div className="repair-kpis pic-kpis-five">
        {cards.map((card) => (
          <article
            className="repair-kpi pic-kpi bg-white/80 dark:bg-slate-900/80! backdrop-blur-md border border-white/60 dark:border-slate-800/60! shadow-xs! rounded-2xl!"
            key={card.id}
          >
            <div className="repair-kpi-top">
              <span>{card.name}</span>
              {card.status && <span className={`repair-status ${card.status === "On Target" ? "good" : "bad"}`}>{card.status}</span>}
            </div>
            <strong>
              {card.display} <small>{card.unit}</small>
            </strong>
            <p>{card.helper}</p>
            <Sparkline success={card.success} />
            <div className="pic-kpi-actions">
              {card.ai && (
                <button type="button" className="pic-ai-btn" onClick={() => setAiCard(card.ai)}>
                  Ask AI
                </button>
              )}
            </div>
          </article>
        ))}
      </div>

      <article className="repair-panel wide">
        <div className="repair-card-head">
          <div>
            <h2>Month to Date</h2>
            <p>{formatDateLabel(monthStart)} – {formatDateLabel(month)} · Assembly</p>
          </div>
        </div>
        <div className="repair-table-scroll">
          <table className="repair-data-table pic-table">
            <thead>
              <tr>
                <th>Plan</th>
                <th>Hasil</th>
                <th>Selisih</th>
                <th>Rate</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{mtd.days > 0 ? formatNumber(mtd.plan) : "—"}</td>
                <td>{mtd.days > 0 ? formatNumber(mtd.actual) : "—"}</td>
                <td>{formatDiff(mtd.diff)}</td>
                <td>{mtd.rate === null ? "—" : `${mtd.rate.toFixed(2)}%`}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>

      <article className="repair-panel wide">
        <div className="repair-card-head">
          <div>
            <h2>Source files</h2>
            <p>Tautan sumber data per KPI.</p>
          </div>
        </div>
        <div className="repair-table-scroll">
          <table className="repair-data-table pic-table">
            <thead>
              <tr>
                <th>KPI</th>
                <th>File</th>
              </tr>
            </thead>
            <tbody>
              {sourceFiles.map((file) => (
                <tr key={file.label}>
                  <td>{file.kpi === "assembly" ? "Assembly" : "Packaging"}</td>
                  <td>
                    {file.url ? (
                      <a href={file.url} target="_blank" rel="noopener noreferrer">{file.label}</a>
                    ) : (
                      file.label
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      <article className="repair-panel wide">
        <div className="repair-card-head">
          <div>
            <h2>Daily Plan vs Hasil</h2>
            <p>{monthLabel} · {activeKpi === "assembly" ? "Assembly" : "Packaging"}</p>
          </div>
          <div className="repair-actions">
            <button
              type="button"
              className={activeKpi === "assembly" ? "repair-primary pic-mini" : "repair-outline pic-mini"}
              onClick={() => setActiveKpi("assembly")}
            >
              Assembly
            </button>
            <button
              type="button"
              className={activeKpi === "packaging" ? "repair-primary pic-mini" : "repair-outline pic-mini"}
              onClick={() => setActiveKpi("packaging")}
            >
              Packaging
            </button>
          </div>
        </div>
        {!monthHasData && <p className="pic-form-hint">Belum ada data. Input lewat Input Data atau import CSV</p>}
        <AssemblyDailyTable
          kpi={activeKpi}
          month={month}
          entries={entries}
          records={records}
          threshold={RATE_THRESHOLD}
          onSelectDay={setSelectedDay}
          selectedDay={selectedDay}
          onCatatAbnormality={onCatatAbnormality}
          onEdit={openEditInput}
        />
      </article>

      {selectedEntry && selectedEntry.lines.length > 0 && <AssemblyLineDetail date={selectedEntry.date} entry={selectedEntry} />}

      <div className="repair-charts pic-qc-glass">
        <article className="repair-panel wide">
          <div className="repair-card-head">
            <div>
              <h2>Plan vs Hasil Harian</h2>
              <p>{monthLabel} · {activeKpi === "assembly" ? "Assembly" : "Packaging"}</p>
            </div>
          </div>
          <div className="line-chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 18, right: 18, left: 6, bottom: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tickMargin={10} interval="preserveStartEnd" />
                <YAxis axisLine={false} tickLine={false} width={56} tickFormatter={(value) => Number(value).toLocaleString("en-US")} />
                <Tooltip content={<ChartTooltip format={(value) => Number(value).toLocaleString("en-US")} />} cursor={{ stroke: "var(--line)" }} />
                <Legend />
                <Bar dataKey="actual" name="Hasil" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                <Line type="monotone" dataKey="plan" name="Plan" stroke="var(--chart-2)" strokeWidth={2} dot={false} connectNulls={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="repair-panel wide">
          <div className="repair-card-head">
            <div>
              <h2>Rate Harian</h2>
              <p>{monthLabel} · ambang {RATE_THRESHOLD.toFixed(2)}%</p>
            </div>
          </div>
          <div className="line-chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rateData} margin={{ top: 18, right: 18, left: 6, bottom: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tickMargin={10} interval="preserveStartEnd" />
                <YAxis domain={["auto", "auto"]} axisLine={false} tickLine={false} width={48} tickFormatter={(value) => `${Number(value).toFixed(0)}%`} />
                <Tooltip content={<ChartTooltip format={(value) => `${Number(value).toFixed(2)}%`} />} cursor={{ stroke: "var(--line)" }} />
                <Legend />
                <ReferenceLine
                  y={RATE_THRESHOLD}
                  stroke="var(--danger)"
                  strokeDasharray="5 5"
                  label={{ value: `Threshold ${RATE_THRESHOLD}%`, position: "insideTopRight", fill: "var(--danger)", fontSize: 10 }}
                />
                <Line type="monotone" dataKey="rate" name="Rate" stroke="var(--chart-1)" strokeWidth={2} connectNulls={false} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </article>
      </div>

      {aiCard && (
        <PicAiInsight
          metricName={aiCard.name}
          actualLabel={aiCard.actualLabel}
          targetLabel={aiCard.targetLabel}
          gapLabel={aiCard.gapLabel}
          direction="higher"
          onClose={() => setAiCard(null)}
        />
      )}
      {dialog && (
        <AssemblyInputDialog
          initialKpi={dialog.kpi}
          initialDate={dialog.date}
          initialPlan={dialog.plan}
          initialActual={dialog.actual}
          initialLinePlan={dialog.linePlan ?? null}
          initialLineActual={dialog.lineActual ?? null}
          onClose={() => setDialog(null)}
          onSaved={onSaved}
        />
      )}
      {toast && <div className="repair-toast"><span>✓</span>{toast}</div>}
    </div>
  );
}
