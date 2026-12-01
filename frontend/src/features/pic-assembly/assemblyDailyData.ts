export type AssemblyKpi = "assembly" | "packaging";

export const RATE_THRESHOLD = 98;

export type LineRow = { mes: string; leader: string; spv: string; model: string; plan: number; actual: number };

export type DailyEntry = { kpi: AssemblyKpi; date: string; plan: number | null; actual: number | null; lines: LineRow[] };

export const octoberTotals = [
  { date: "2026-10-01", plan: 10080, actual: 10082 },
  { date: "2026-10-02", plan: 5040, actual: 5042 },
  { date: "2026-10-05", plan: 13410, actual: 13442 },
  { date: "2026-10-06", plan: 10080, actual: 10139 },
  { date: "2026-10-07", plan: 8400, actual: 8431 },
  { date: "2026-10-08", plan: 6830, actual: 6938 },
  { date: "2026-10-09", plan: 4900, actual: 4961 },
];

export const novemberLines = [
  { date: "2026-11-02", mes: "TAC20603", leader: "Rudiyansyah", spv: "Ikhwan", model: "Nairobi-A ABB", plan: 2100, actual: 2100 },
  { date: "2026-11-02", mes: "TAC20604", leader: "Edi Prasetyo", spv: "Ikhwan", model: "Cruiser-B4 ABB", plan: 3100, actual: 3101 },
  { date: "2026-11-02", mes: "TAC20605", leader: "Moch Zakaria", spv: "Ikhwan", model: "Doraemon-B5", plan: 3200, actual: 3200 },
  { date: "2026-11-02", mes: "TAC20606", leader: "Agus Riyadi", spv: "Ikhwan", model: "Nairobi-P", plan: 1890, actual: 1890 },
  { date: "2026-11-03", mes: "TAC20603", leader: "Rudiyansyah", spv: "Ikhwan", model: "Nairobi-A ABB", plan: 3070, actual: 3071 },
  { date: "2026-11-03", mes: "TAC20604", leader: "Edi Prasetyo", spv: "Ikhwan", model: "Cruiser-B4 ABB", plan: 3870, actual: 3875 },
  { date: "2026-11-03", mes: "TAC20605", leader: "Moch Zakaria", spv: "Ikhwan", model: "Doraemon-B5", plan: 3600, actual: 3617 },
  { date: "2026-11-03", mes: "TAC20606", leader: "Agus Riyadi", spv: "Ikhwan", model: "Nairobi-P", plan: 3020, actual: 3020 },
  { date: "2026-11-04", mes: "TAC20601", leader: "Moch Zakaria", spv: "Ikhwan", model: "Cruiser-B4 ABB", plan: 3660, actual: 3003 },
  { date: "2026-11-04", mes: "TAC20603", leader: "Rudiyansyah", spv: "Ikhwan", model: "Nairobi-A ABB", plan: 3440, actual: 3442 },
  { date: "2026-11-04", mes: "TAC20604", leader: "Edi Prasetyo", spv: "Ikhwan", model: "Cruiser-B4 ABB", plan: 3870, actual: 4300 },
  { date: "2026-11-04", mes: "TAC20606", leader: "Agus Riyadi", spv: "Ikhwan", model: "Nairobi-P", plan: 4200, actual: 4204 },
  { date: "2026-11-05", mes: "TAC20601", leader: "Moch Zakaria", spv: "Ikhwan", model: "Cruiser-B4 ABB", plan: 3870, actual: 4100 },
  { date: "2026-11-05", mes: "TAC20603", leader: "Agus Riyadi", spv: "Ikhwan", model: "Nairobi-A ABB", plan: 3440, actual: 3444 },
  { date: "2026-11-05", mes: "TAC20604", leader: "Edi Prasetyo", spv: "Ikhwan", model: "Cruiser-B4 ABB", plan: 3870, actual: 3873 },
  { date: "2026-11-05", mes: "TAC20606", leader: "Rudiyansyah", spv: "Ikhwan", model: "Nairobi-P", plan: 3990, actual: 3992 },
  { date: "2026-11-06", mes: "TAC20601", leader: "Moch Zakaria", spv: "Ikhwan", model: "Cruiser-B4 ABB", plan: 3870, actual: 3871 },
  { date: "2026-11-06", mes: "TAC20602", leader: "Agus Riyadi", spv: "Ikhwan", model: "Latte-M ABB", plan: 3870, actual: 3871 },
  { date: "2026-11-06", mes: "TAC20605", leader: "Edi Prasetyo", spv: "Ikhwan", model: "Baikal-B4-LX (CPH2847 1 Online screw & 1 Double screw)", plan: 1890, actual: 1890 },
  { date: "2026-11-06", mes: "TAC20606", leader: "Rudiyansyah", spv: "Ikhwan", model: "Nairobi-P", plan: 3780, actual: 3780 },
  { date: "2026-11-09", mes: "TAC20601", leader: "Moch Zakaria", spv: "Ikhwan", model: "Cruiser-B4 ABB", plan: 3870, actual: 3871 },
  { date: "2026-11-09", mes: "TAC20602", leader: "Agus Riyadi", spv: "Ikhwan", model: "Latte-M ABB", plan: 4200, actual: 4201 },
  { date: "2026-11-09", mes: "TAC20603", leader: "Rudiyansyah", spv: "Ikhwan", model: "Nairobi-A ABB", plan: 3440, actual: 3452 },
  { date: "2026-11-09", mes: "TAC20605", leader: "Edi Prasetyo", spv: "Ikhwan", model: "Baikal-B4-LX (CPH2847 1 Online screw & 1 Double screw)", plan: 3330, actual: 3330 },
  { date: "2026-11-10", mes: "TAC20601", leader: "Moch Zakaria", spv: "Ikhwan", model: "Cruiser-B4 ABB", plan: 3870, actual: 3880 },
  { date: "2026-11-10", mes: "TAC20602", leader: "Alif Maulana", spv: "Ikhwan", model: "Latte-M ABB", plan: 4200, actual: 4201 },
  { date: "2026-11-10", mes: "TAC20603", leader: "Rudiyansyah", spv: "Ikhwan", model: "Nairobi-A ABB", plan: 3440, actual: 3445 },
  { date: "2026-11-10", mes: "TAC20604", leader: "Edi Prasetyo", spv: "Ikhwan", model: "Cruiser-B4 ABB", plan: 1720, actual: 1723 },
  { date: "2026-11-10", mes: "TAC20605", leader: "Edi Prasetyo", spv: "Ikhwan", model: "Baikal-B4-LX (CPH2847 1 Online screw & 1 Double screw)", plan: 1800, actual: 1801 },
];

export const sourceFiles = [
  { kpi: "assembly" as const, label: "Production Output Report Oktober.xlsx", url: "" },
  { kpi: "packaging" as const, label: "Finishgood+2026.xlsx", url: "" },
];

export type RangeSummary = { plan: number; actual: number; days: number; rate: number | null; diff: number | null };

export function rateOf(plan: number | null, actual: number | null): number | null {
  if (plan === null || actual === null || plan <= 0) return null;
  return (actual / plan) * 100;
}

export function diffOf(plan: number | null, actual: number | null): number | null {
  if (plan === null || actual === null || plan <= 0) return null;
  return actual - plan;
}

export function sumRange(entries: DailyEntry[], kpi: AssemblyKpi, startIso: string, endIso: string): RangeSummary {
  let plan = 0;
  let actual = 0;
  let days = 0;
  for (const entry of entries) {
    if (entry.kpi !== kpi) continue;
    if (entry.date < startIso || entry.date > endIso) continue;
    const rate = rateOf(entry.plan, entry.actual);
    if (rate === null || entry.plan === null || entry.actual === null) continue;
    plan += entry.plan;
    actual += entry.actual;
    days += 1;
  }
  return {
    plan,
    actual,
    days,
    rate: days > 0 && plan > 0 ? (actual / plan) * 100 : null,
    diff: days > 0 ? actual - plan : null,
  };
}

export function needsNote(entry: DailyEntry): boolean {
  const dayRate = rateOf(entry.plan, entry.actual);
  if (dayRate !== null && dayRate < RATE_THRESHOLD) return true;
  return entry.lines.some((line) => {
    const lineRate = rateOf(line.plan, line.actual);
    return lineRate !== null && lineRate < RATE_THRESHOLD;
  });
}

export function buildSeedEntries(): DailyEntry[] {
  const october: DailyEntry[] = octoberTotals.map((row) => ({
    kpi: "assembly",
    date: row.date,
    plan: row.plan,
    actual: row.actual,
    lines: [],
  }));

  const dates: string[] = [];
  const grouped = new Map<string, LineRow[]>();
  for (const row of novemberLines) {
    if (!grouped.has(row.date)) {
      grouped.set(row.date, []);
      dates.push(row.date);
    }
    grouped.get(row.date)!.push({
      mes: row.mes,
      leader: row.leader,
      spv: row.spv,
      model: row.model,
      plan: row.plan,
      actual: row.actual,
    });
  }

  const november: DailyEntry[] = dates.map((date) => {
    const lines = grouped.get(date) ?? [];
    return {
      kpi: "assembly",
      date,
      plan: lines.reduce((sum, line) => sum + line.plan, 0),
      actual: lines.reduce((sum, line) => sum + line.actual, 0),
      lines,
    };
  });

  return [...october, ...november].sort((a, b) => a.date.localeCompare(b.date));
}
