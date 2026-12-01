"use client";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import PicAiInsight from "@/features/pic-repair/PicAiInsight";
import type { Direction } from "@/features/repair/RepairDashboard";
import {
  KEY_STATION_MIN_SIMILARITY,
  READINESS_TARGET_PERCENT,
  iwcBtbSet1,
  iwcBtbSet2,
  iwcStations,
  keyStationRisks,
  readinessByCategory,
  readinessOf,
  type IwcChecklistItem,
} from "@/features/iwc/iwcData";
import { useIwcChecklist } from "@/features/iwc/iwcStore";
import IwcChecklistUpdateDialog from "@/features/iwc/IwcChecklistUpdateDialog";

type IwcCard = {
  id: string;
  name: string;
  display: string;
  unit: string;
  helper: string;
  targetLabel: string;
  good: boolean;
  direction: Direction;
  actualLabel: string;
  gapLabel: string;
};

type AiCard = Pick<IwcCard, "name" | "actualLabel" | "targetLabel" | "gapLabel" | "direction">;

type CategoryRow = { category: string; complete: number; pending: number; total: number; label: string };

function formatDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
}

function CategoryTick({ x, y, payload, rows }: { x?: number; y?: number; payload?: { value?: string }; rows: CategoryRow[] }) {
  const row = rows.find((item) => item.category === payload?.value);
  return (
    <text x={x} y={y} dy={4} textAnchor="end" fill="var(--muted)" fontSize={10}>
      {row ? `${row.category} ${row.label}` : payload?.value}
    </text>
  );
}

export default function PicIwcHome() {
  const items = useIwcChecklist();
  const [editing, setEditing] = useState<IwcChecklistItem | null>(null);
  const [toast, setToast] = useState(false);
  const [aiCard, setAiCard] = useState<AiCard | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  const readiness = readinessOf(items);
  const readinessPercent = readiness.percent ?? 0;
  const pending = items.filter((item) => item.status === "UnComplete").length;

  const keyStations = useMemo(() => iwcStations.filter((station) => station.keyPosition), []);
  const staffedKey = keyStations.filter((station) => Boolean(station.operator)).length;
  const staffedPercent = keyStations.length > 0 ? (staffedKey / keyStations.length) * 100 : 0;
  const lowSimilarity = keyStations.filter((station) => station.similarity < KEY_STATION_MIN_SIMILARITY).length;

  const btbChecks = useMemo(() => [...iwcBtbSet1, ...iwcBtbSet2], []);
  const btbNg = btbChecks.reduce((sum, check) => sum + check.ng, 0);
  const btbTotal = btbChecks.reduce((sum, check) => sum + check.ng + check.ok, 0);
  const btbRate = btbTotal > 0 ? (btbNg / btbTotal) * 100 : 0;

  const cards = useMemo<IwcCard[]>(() => [
    {
      id: "readiness",
      name: "Readiness Rate",
      display: readinessPercent.toFixed(2),
      unit: "%",
      helper: `${readiness.complete} / ${readiness.total} items`,
      targetLabel: `${READINESS_TARGET_PERCENT}%`,
      good: readinessPercent >= READINESS_TARGET_PERCENT,
      direction: "higher",
      actualLabel: `${readinessPercent.toFixed(2)}%`,
      gapLabel: `${Math.max(0, READINESS_TARGET_PERCENT - readinessPercent).toFixed(2)}%`,
    },
    {
      id: "pending",
      name: "Pending Items",
      display: String(pending),
      unit: "items",
      helper: "UnComplete checklist items",
      targetLabel: "0",
      good: pending === 0,
      direction: "lower",
      actualLabel: `${pending} items`,
      gapLabel: String(pending),
    },
    {
      id: "staffed",
      name: "Key Stations Staffed",
      display: `${staffedKey} / ${keyStations.length}`,
      unit: `${staffedPercent.toFixed(2)}%`,
      helper: "Key stations with operator",
      targetLabel: "100%",
      good: staffedPercent >= READINESS_TARGET_PERCENT,
      direction: "higher",
      actualLabel: `${staffedKey} / ${keyStations.length}`,
      gapLabel: `${Math.max(0, READINESS_TARGET_PERCENT - staffedPercent).toFixed(2)}%`,
    },
    {
      id: "low-similarity",
      name: "Low-Similarity Key Stations",
      display: String(lowSimilarity),
      unit: "stations",
      helper: `Rule: < ${KEY_STATION_MIN_SIMILARITY * 100}% needs staffing change or pre-training`,
      targetLabel: "0",
      good: lowSimilarity === 0,
      direction: "lower",
      actualLabel: `${lowSimilarity} stations`,
      gapLabel: String(lowSimilarity),
    },
    {
      id: "btb-ng",
      name: "Training BTB NG Rate",
      display: btbRate.toFixed(2),
      unit: "%",
      helper: `${btbNg} NG / ${btbTotal} checks`,
      // Sheet tidak mencantumkan target NG rate BTB; 0% dipakai sebagai asumsi launch readiness.
      targetLabel: "0%",
      good: btbNg === 0,
      direction: "lower",
      actualLabel: `${btbRate.toFixed(2)}%`,
      gapLabel: `${btbRate.toFixed(2)}%`,
    },
  ], [btbNg, btbRate, btbTotal, lowSimilarity, pending, readiness.complete, readiness.total, readinessPercent, staffedKey, staffedPercent, keyStations.length]);

  const categoryRows = useMemo<CategoryRow[]>(() => readinessByCategory(items).map((row) => ({
    category: row.category,
    complete: row.complete,
    pending: row.pending,
    total: row.total,
    label: `${row.complete}/${row.total}`,
  })), [items]);

  const openItems = useMemo(() => items
    .filter((item) => item.status === "UnComplete")
    .sort((a, b) => a.deadline.localeCompare(b.deadline) || a.category.localeCompare(b.category)), [items]);

  const risks = keyStationRisks(iwcStations);

  const showToast = () => {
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
          <p>IWC Limited edition launch readiness • Snapshot H-3 • Deadlines 15–16 Jul 2026</p>
        </div>
      </div>

      <div className="repair-kpis pic-kpis-five">
        {cards.map((card) => (
          <article className="repair-kpi pic-kpi bg-white dark:bg-slate-900! border border-gray-200/80!" key={card.id}>
            <div className="repair-kpi-top">
              <span>{card.name}</span>
              <span className={`repair-status ${card.good ? "good" : "bad"}`}>{card.good ? "On Target" : "Off Target"}</span>
            </div>
            <strong>{card.display} <small>{card.unit}</small></strong>
            <p>{card.helper}</p>
            <p>Target: {card.targetLabel}</p>
            {card.id === "readiness" ? (
              <div className="pic-progress large" style={{ height: 6, borderRadius: 999 }}>
                <i style={{ width: `${Math.min(Math.max(readinessPercent, 0), 100)}%` }} />
              </div>
            ) : null}
            <div className="pic-kpi-actions">
              {!card.good ? (
                <button type="button" className="pic-ai-btn" onClick={() => setAiCard(card)}>Ask AI</button>
              ) : null}
            </div>
          </article>
        ))}
      </div>

      <div className="repair-charts">
        <article className="repair-panel wide">
          <div className="repair-card-head">
            <div>
              <h2>Readiness by Category</h2>
              <p>Complete versus pending launch items per category</p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={categoryRows} layout="vertical" margin={{ top: 8, right: 36, left: 8, bottom: 8 }} barCategoryGap={12}>
              <CartesianGrid horizontal={false} stroke="var(--line)" />
              <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--faint)" }} />
              <YAxis type="category" dataKey="category" width={190} axisLine={false} tickLine={false} tick={<CategoryTick rows={categoryRows} />} />
              <Tooltip contentStyle={{ borderRadius: 10, border: "1px solid var(--border)", background: "var(--card)", fontSize: 11 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="complete" name="Complete" stackId="readiness" fill="var(--success)" radius={[4, 0, 0, 4]} />
              <Bar dataKey="pending" name="Pending" stackId="readiness" fill="var(--line)" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </article>

        <article className="repair-panel wide">
          <div className="repair-card-head">
            <div>
              <h2>Open Readiness Items</h2>
              <p>UnComplete items sorted by deadline and category</p>
            </div>
          </div>
          <div className="repair-table-scroll">
            <table className="repair-data-table pic-table">
              <thead>
                <tr>
                  <th>Category / Subject</th>
                  <th>Follow Point</th>
                  <th>Follower</th>
                  <th>Deadline</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {openItems.length === 0 ? (
                  <tr><td colSpan={6}>No data</td></tr>
                ) : openItems.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.category}</strong>
                      <p className="pic-clamp" style={{ whiteSpace: "pre-line" }}>{item.subject || "-"}</p>
                    </td>
                    <td><p className="pic-clamp" style={{ whiteSpace: "pre-line" }}>{item.followPoint || "-"}</p></td>
                    <td>{item.follower || "-"}</td>
                    <td>
                      <span className="pic-date">{formatDate(item.deadline)}</span>
                      {item.deadline < todayIso && item.status === "UnComplete" ? <span className="repair-status bad">Overdue</span> : null}
                    </td>
                    <td><span className={`repair-status ${item.status === "Complete" ? "good" : "bad"}`}>{item.status}</span></td>
                    <td><button type="button" className="repair-primary pic-mini" onClick={() => setEditing(item)}>Update</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="repair-panel wide">
          <div className="repair-card-head">
            <div>
              <h2>Key Stations at Risk</h2>
              <p>Key stations below {KEY_STATION_MIN_SIMILARITY * 100}% similarity or without operator</p>
            </div>
          </div>
          {risks.length === 0 ? (
            <div className="abnormality-empty">No key station at risk</div>
          ) : (
            <div className="repair-table-scroll">
              <table className="repair-data-table pic-table">
                <thead>
                  <tr>
                    <th>No SOP</th>
                    <th>Process</th>
                    <th>Section</th>
                    <th>Similarity (%)</th>
                    <th>Operator</th>
                    <th>Required action</th>
                  </tr>
                </thead>
                <tbody>
                  {risks.map((station) => (
                    <tr key={station.id}>
                      <td><strong>{station.no}</strong></td>
                      <td>{station.process}</td>
                      <td>{station.section}</td>
                      <td><span className="fail-cell">{(station.similarity * 100).toFixed(2)}%</span></td>
                      <td>{station.operator ?? "Not assigned"}</td>
                      <td>Adjust personnel or pre-train</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
      </div>

      {editing ? (
        <IwcChecklistUpdateDialog item={editing} onClose={() => setEditing(null)} onSaved={showToast} />
      ) : null}
      {toast ? <div className="repair-toast"><span>✓</span>Data berhasil disimpan</div> : null}
      {aiCard ? (
        <PicAiInsight
          metricName={aiCard.name}
          actualLabel={aiCard.actualLabel}
          targetLabel={aiCard.targetLabel}
          gapLabel={aiCard.gapLabel}
          direction={aiCard.direction}
          onClose={() => setAiCard(null)}
        />
      ) : null}
    </div>
  );
}
