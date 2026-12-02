"use client";
import { Fragment, useMemo, useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  E2E_MONTHS,
  monthlyTotals,
  totalAnnualTarget,
  type E2eSegment,
  type E2eStage,
  e2eStages,
} from "@/features/e2e-delivery/e2eDeliveryData";
import { useE2eActuals, withE2eActuals } from "@/features/e2e-delivery/e2eKpiStore";

const segmentHue: Record<E2eSegment, string> = {
  Domestic: "var(--chart-1)",
  "International Logistics": "var(--chart-2)",
  "Local Customs & Logistics": "var(--chart-3)",
  Factory: "var(--chart-4)",
};

function buildStageColors(stages: E2eStage[]): Record<string, string> {
  const colors: Record<string, string> = {};
  (Object.keys(segmentHue) as E2eSegment[]).forEach((segment) => {
    const members = stages.filter((stage) => stage.segment === segment);
    const hue = segmentHue[segment];
    members.forEach((stage, index) => {
      if (members.length === 1) {
        colors[stage.id] = hue;
      } else if (index === 0) {
        colors[stage.id] = `color-mix(in srgb, ${hue} 55%, #ffffff)`;
      } else if (index === members.length - 1 && members.length > 2) {
        colors[stage.id] = `color-mix(in srgb, ${hue} 68%, #000000)`;
      } else {
        colors[stage.id] = hue;
      }
    });
  });
  return colors;
}

const stageColors = buildStageColors(e2eStages);

function formatDays(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

function formatDiff(value: number): string {
  if (value === 0) return "0";
  return `${value > 0 ? "+" : ""}${value.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

type AxisTickProps = {
  x?: string | number;
  y?: string | number;
  payload?: { value?: string | number };
};

function MonthTick({ x = 0, y = 0, payload, noDataMonths }: AxisTickProps & { noDataMonths: Set<string> }) {
  const month = String(payload?.value ?? "");
  const px = Number(x) || 0;
  const py = Number(y) || 0;
  return (
    <g transform={`translate(${px},${py})`}>
      <text x={0} y={0} dy={12} textAnchor="middle" fill="var(--muted)" fontSize={11}>{month}</text>
      {noDataMonths.has(month) ? (
        <text x={0} y={0} dy={26} textAnchor="middle" fill="var(--danger)" fontSize={9}>No data</text>
      ) : null}
    </g>
  );
}

type CompositionTooltipProps = {
  active?: boolean;
  label?: string | number;
  stages: E2eStage[];
  colors: Record<string, string>;
  actualTotals: (number | null)[];
  targetTotals: (number | null)[];
};

function CompositionTooltip({ active, label, stages, colors, actualTotals, targetTotals }: CompositionTooltipProps) {
  if (!active || label === undefined || label === null) return null;
  const month = String(label);
  const monthIndex = E2E_MONTHS.indexOf(month as (typeof E2E_MONTHS)[number]);
  if (monthIndex < 0) return null;

  const shellStyle = {
    background: "color-mix(in srgb, var(--card) 95%, transparent)",
    border: "1px solid var(--border)",
    color: "var(--text)",
  } as const;
  const totalActual = actualTotals[monthIndex];
  const totalTarget = targetTotals[monthIndex];

  if (totalActual === null || totalActual === undefined || totalTarget === null || totalTarget === undefined) {
    return (
      <div className="rounded-xl px-2.5 py-2 text-[10px] shadow-lg backdrop-blur-md" style={shellStyle}>
        <div className="font-semibold">{month}</div>
        <div style={{ color: "var(--muted)" }}>No data</div>
      </div>
    );
  }

  const totalDiff = Math.round((totalActual - totalTarget) * 100) / 100;

  return (
    <div className="rounded-xl px-2.5 py-2 text-[10px] shadow-lg backdrop-blur-md" style={{ ...shellStyle, width: 250 }}>
      <div className="mb-1 flex items-center justify-between gap-2 border-b pb-1" style={{ borderColor: "var(--border)" }}>
        <span className="font-semibold">{month}</span>
        <span style={{ color: "var(--muted)" }}>Act · Target · Δ</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) auto auto auto", columnGap: 6, rowGap: 2 }}>
        {stages.map((stage) => {
          const actual = stage.actualByMonth[monthIndex];
          const target = stage.targetByMonth[monthIndex];
          const diff = actual === null || actual === undefined || target === null || target === undefined
            ? null
            : Math.round((actual - target) * 100) / 100;
          return (
            <Fragment key={stage.id}>
              <span className="flex min-w-0 items-center gap-1">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: colors[stage.id] }} />
                <span className="truncate" style={{ maxWidth: 118 }}>{stage.name}</span>
              </span>
              <span className="tabular-nums" style={{ textAlign: "right" }}>{formatDays(actual)}</span>
              <span className="tabular-nums" style={{ textAlign: "right", color: "var(--muted)" }}>{formatDays(target)}</span>
              <span
                className="tabular-nums"
                style={{ textAlign: "right", color: diff === null ? "var(--muted)" : diff > 0 ? "var(--danger)" : "var(--success)" }}
              >
                {diff === null ? "—" : formatDiff(diff)}
              </span>
            </Fragment>
          );
        })}
        <div style={{ gridColumn: "1 / -1", height: 1, background: "var(--border)", margin: "3px 0" }} />
        <span className="font-semibold">Total</span>
        <span className="tabular-nums font-semibold" style={{ textAlign: "right" }}>{formatDays(totalActual)}</span>
        <span className="tabular-nums font-semibold" style={{ textAlign: "right" }}>{formatDays(totalTarget)}</span>
        <span
          className="tabular-nums font-semibold"
          style={{ textAlign: "right", color: totalDiff > 0 ? "var(--danger)" : "var(--success)" }}
        >
          {formatDiff(totalDiff)}
        </span>
      </div>
    </div>
  );
}

export default function E2eDeliveryMonitoring() {
  const [mode, setMode] = useState<"actual" | "gap">("actual");
  const actuals = useE2eActuals();
  const liveStages = useMemo(() => withE2eActuals(actuals), [actuals]);
  const orderedStages = useMemo(
    () => e2eStages.map((stage) => liveStages.find((live) => live.id === stage.id) ?? stage),
    [liveStages],
  );
  const actualTotals = useMemo(() => monthlyTotals("actual", orderedStages), [orderedStages]);
  const targetTotals = useMemo(() => monthlyTotals("target", orderedStages), [orderedStages]);
  const noDataMonths = useMemo(
    () => new Set(E2E_MONTHS.filter((_, monthIndex) => actualTotals[monthIndex] === null)),
    [actualTotals],
  );

  const chartData = useMemo(() => E2E_MONTHS.map((month, monthIndex) => {
    const row: Record<string, string | number | null> = { month, targetTotal: targetTotals[monthIndex] };
    for (const stage of orderedStages) {
      const actual = stage.actualByMonth[monthIndex];
      const target = stage.targetByMonth[monthIndex];
      row[stage.id] = mode === "actual"
        ? actual
        : actual === null || actual === undefined || target === null || target === undefined
          ? null
          : Math.round((actual - target) * 100) / 100;
    }
    return row;
  }), [orderedStages, targetTotals, mode]);

  const total2025 = Math.round(e2eStages.reduce((total, stage) => total + stage.achieved2025, 0) * 100) / 100;
  const reduction = total2025 - totalAnnualTarget;
  const reductionPct = total2025 > 0 ? (reduction / total2025) * 100 : 0;

  return (
    <div className="pic-page">
      <div className="repair-header">
        <div>
          <div className="repair-eyebrow">MONITORING • PIC AREA</div>
          <div className="repair-title-row">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">End-to-End Delivery Monitoring</h1>
          </div>
          <p>Read-only view of full-chain delivery timeliness, measured in days.</p>
        </div>
      </div>

      <div className="repair-kpis pic-kpis-three">
        <article className="repair-kpi pic-kpi bg-white dark:bg-slate-900! border border-gray-200/80!">
          <div className="repair-kpi-top"><span>2025 Actual</span></div>
          <strong>{formatDays(total2025)} <small>days</small></strong>
          <p>Sum of achieved 2025 per stage</p>
        </article>
        <article className="repair-kpi pic-kpi bg-white dark:bg-slate-900! border border-gray-200/80!">
          <div className="repair-kpi-top"><span>2026 Target</span></div>
          <strong>{formatDays(totalAnnualTarget)} <small>days</small></strong>
          <p>Sum of 2026 target per stage</p>
        </article>
        <article className="repair-kpi pic-kpi bg-white dark:bg-slate-900! border border-gray-200/80!">
          <div className="repair-kpi-top"><span>Reduction</span><span className={`repair-status ${reduction > 0 ? "good" : "bad"}`}>{reduction > 0 ? "Improving" : "Up"}</span></div>
          <strong>{formatDays(reduction)} <small>days</small></strong>
          <p>{reductionPct.toLocaleString("en-US", { maximumFractionDigits: 2 })}% lower than 2025</p>
        </article>
      </div>

      <div className="repair-charts">
        <article className="repair-panel wide">
          <div className="repair-card-head">
            <div><h2>Monthly Composition</h2><p>Stacked per stage; switch between actual days and gap vs target.</p></div>
            <div className="sq-period" role="group" aria-label="Composition mode">
              <button type="button" className={mode === "actual" ? "active" : ""} onClick={() => setMode("actual")}>Actual</button>
              <button type="button" className={mode === "gap" ? "active" : ""} onClick={() => setMode("gap")}>Gap vs Target</button>
            </div>
          </div>
          <div className="line-chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 12, right: 12, left: 4, bottom: 0 }}>
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  height={38}
                  tick={(props: AxisTickProps) => <MonthTick {...props} noDataMonths={noDataMonths} />}
                />
                <YAxis axisLine={false} tickLine={false} width={44} />
                <Tooltip
                  cursor={{ fill: "var(--chart-cursor)" }}
                  content={
                    <CompositionTooltip
                      stages={orderedStages}
                      colors={stageColors}
                      actualTotals={actualTotals}
                      targetTotals={targetTotals}
                    />
                  }
                />
                <Legend wrapperStyle={{ paddingTop: 6, marginTop: 0 }} />
                {orderedStages.map((stage) => (
                  <Bar
                    key={stage.id}
                    dataKey={stage.id}
                    name={stage.name}
                    stackId={mode === "actual" ? "actual" : "gap"}
                    fill={stageColors[stage.id]}
                    radius={mode === "actual" ? [2, 2, 0, 0] : 0}
                  />
                ))}
                {mode === "actual" ? (
                  <Line type="linear" dataKey="targetTotal" name="Target (sum of stages)" stroke="var(--danger)" strokeWidth={2} dot={false} connectNulls />
                ) : (
                  <ReferenceLine y={0} stroke="var(--muted)" strokeDasharray="4 4" />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="repair-panel wide">
          <div className="repair-card-head">
            <div><h2>Actual − Target Heatmap</h2><p>Red when actual is above target. Empty months show —.</p></div>
          </div>
          <div className="repair-table-scroll">
            <table className="repair-data-table pic-table">
              <thead>
                <tr>
                  <th className="sticky-col">Stage</th>
                  {E2E_MONTHS.map((month) => <th key={month}>{month}</th>)}
                </tr>
              </thead>
              <tbody>
                {orderedStages.map((stage) => (
                  <tr key={stage.id}>
                    <td className="sticky-col"><strong>{stage.name}</strong></td>
                    {E2E_MONTHS.map((month, monthIndex) => {
                      const actual = stage.actualByMonth[monthIndex];
                      const target = stage.targetByMonth[monthIndex];
                      if (actual === null || actual === undefined || target === null || target === undefined) {
                        return <td key={month} style={{ color: "var(--muted)" }}>—</td>;
                      }
                      const diff = Math.round((actual - target) * 100) / 100;
                      return <td key={month} className={diff > 0 ? "fail-cell" : "pass-cell"}>{formatDiff(diff)}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="repair-panel wide">
          <div className="repair-card-head">
            <div><h2>Improvement Direction</h2><p>2025 achievement, 2026 target, and improvement direction per stage.</p></div>
          </div>
          <div className="repair-table-scroll">
            <table className="repair-data-table pic-table">
              <thead><tr><th>Stage</th><th>2025</th><th>2026 Target</th><th>Improvement</th></tr></thead>
              <tbody>
                {orderedStages.map((stage) => (
                  <tr key={stage.id}>
                    <td><strong>{stage.name}</strong></td>
                    <td>{formatDays(stage.achieved2025)}</td>
                    <td>{formatDays(stage.target2026)}</td>
                    <td>{stage.improvement}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </div>
    </div>
  );
}
