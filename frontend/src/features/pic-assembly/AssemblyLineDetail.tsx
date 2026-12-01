"use client";
import { RATE_THRESHOLD, diffOf, rateOf, type DailyEntry } from "@/features/pic-assembly/assemblyDailyData";

type AssemblyLineDetailProps = {
  date: string;
  entry: DailyEntry | null;
};

function formatDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatNumber(value: number | null): string {
  return value === null ? "—" : value.toLocaleString("en-US");
}

function formatDiff(value: number | null): string {
  if (value === null) return "—";
  const rounded = Math.round(value);
  return `${rounded > 0 ? "+" : ""}${rounded.toLocaleString("en-US")}`;
}

export default function AssemblyLineDetail({ date, entry }: AssemblyLineDetailProps) {
  const lines = entry?.lines ?? [];

  return (
    <article className="repair-panel wide">
      <div className="repair-card-head">
        <div>
          <h2>Line Detail — {formatDate(date)}</h2>
          <p>Detail plan dan hasil per MES untuk tanggal ini.</p>
        </div>
      </div>
      {lines.length === 0 ? (
        <div className="abnormality-empty">Tidak ada detail line untuk tanggal ini (detail tersedia dari data Detail Target, November 2026).</div>
      ) : (
        <div className="repair-table-scroll">
          <table className="repair-data-table pic-table">
            <thead>
              <tr>
                <th>MES</th>
                <th>Leader</th>
                <th>Model</th>
                <th>Plan</th>
                <th>Hasil</th>
                <th>Selisih</th>
                <th>Rate</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => {
                const rate = rateOf(line.plan, line.actual);
                const behind = rate !== null && rate < RATE_THRESHOLD;
                return (
                  <tr key={`${line.mes}-${line.model}`} style={behind ? { background: "rgba(214, 69, 69, 0.08)" } : undefined}>
                    <td>{line.mes}</td>
                    <td>{line.leader}</td>
                    <td>{line.model}</td>
                    <td>{formatNumber(line.plan)}</td>
                    <td>{formatNumber(line.actual)}</td>
                    <td>{formatDiff(diffOf(line.plan, line.actual))}</td>
                    <td>{rate === null ? "—" : `${rate.toFixed(2)}%`}</td>
                    <td>{rate === null ? "—" : <span className={`repair-status ${behind ? "bad" : "good"}`}>{behind ? "Behind" : "Achieved"}</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </article>
  );
}
