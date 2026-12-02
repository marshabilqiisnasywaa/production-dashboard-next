import { isOnTarget } from "@/features/repair/RepairDashboard";

export const E2E_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export type E2eSegment = "Domestic" | "International Logistics" | "Local Customs & Logistics" | "Factory";

export type E2eStage = {
  id: string;
  segment: E2eSegment;
  name: string;
  owner: string;
  monitor: string;
  achieved2025: number;
  target2026: number;
  standard: string;
  source: string;
  sourceUrl?: string;
  improvement: string;
  targetByMonth: (number | null)[];
  actualByMonth: (number | null)[];
};

// Sumber: kpi_bang_rey.xlsx, sheet KPI. Satuan hari, makin kecil makin baik.
// CATATAN SUMBER: total capaian 2025 berbeda antar sheet (65.79 di sheet KPI, 65.97 di Sheet2,
// 63.89 di sheet definisi). Angka di bawah memakai jumlah achieved2025 per tahap (sheet KPI).
export const e2eStages: E2eStage[] = [
  { id: "ckd-wo-to-warehouse", segment: "Domestic", name: "CKD Work Order → Warehouse Receipt",
    owner: "Wang Qinwei", monitor: "Fan Langbing", achieved2025: 4, target2026: 3.5, standard: "4 days",
    source: "iPlan (by work order)", sourceUrl: "https://isc-g-iplan.myoas.com/wip/order/discrete/orderWorkbench",
    improvement: "CKD → SKD switch, complete-kit work order release",
    targetByMonth: [4, 4, 4, 4, 4, 4, 3.5, 3.5, 3.5, 3.5, 3.5, 3.5],
    actualByMonth: [2.33, 3.6, 2.09, 2.52, 2.4, 2.37, 2.7, 2.07, null, null, null, null] },
  { id: "ckd-warehouse-to-pickup", segment: "Domestic", name: "CKD Warehouse → Logistics Pickup",
    owner: "Feng Haiping", monitor: "Fan Langbing", achieved2025: 4, target2026: 3, standard: "Inspection: 5 days, no inspection: 3 days",
    source: "TMS (by work order)", sourceUrl: "https://tms.myoas.com/",
    improvement: "After AEO certification (June) cancel bill-of-lading inspection",
    targetByMonth: [4, 4, 4, 4, 4, 4, 4, 3, 3, 3, 3, 3],
    actualByMonth: [4.49, 4.04, 3.51, 3.41, 2.73, 4, 2.92, 2.8, null, null, null, null] },
  { id: "pickup-to-port", segment: "International Logistics", name: "Logistics Pickup → Destination Port",
    owner: "Feng Haiping", monitor: "Fan Langbing", achieved2025: 15, target2026: 13, standard: "Air: 3 days, sea: 15 days (Indonesia ~80% sea)",
    source: "TMS (by work order)", sourceUrl: "https://tms.myoas.com/",
    improvement: "Air freight ratio from 24% to 20%",
    targetByMonth: [13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13],
    actualByMonth: [10.09, 8.09, 7.01, 8.41, 7.59, 7.9, 7.13, 7.1, null, null, null, null] },
  { id: "port-to-customs", segment: "Local Customs & Logistics", name: "Port Arrival → Customs Clearance",
    owner: "Zhang Dishan", monitor: "Fan Langbing", achieved2025: 1.8, target2026: 1.5, standard: "Clearance: 2 days",
    source: "TMS / Finance (Putri)",
    improvement: "After AEO certification goods are exempt from inspection (June)",
    targetByMonth: [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5],
    actualByMonth: [1.4, 1.5, 1.61, 1.4, 1.79, 1.31, 1.42, 1.16, null, null, null, null] },
  { id: "customs-to-factory", segment: "Local Customs & Logistics", name: "Customs Clearance → Factory Warehouse",
    owner: "Hendra", monitor: "Fan Langbing", achieved2025: 0.4, target2026: 0.3, standard: "8 hours",
    source: "WH Audit (Wahyu Dian Tantini), trade-flow in-transit document receipt time",
    improvement: "Logistics network setup, appointment management, integrated scan delivery",
    targetByMonth: [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3],
    actualByMonth: [0.35, 0.28, 0.21, 0.15, 0.2, 0.17, 0.28, 0.1, null, null, null, null] },
  { id: "raw-material-turnover", segment: "Factory", name: "Raw Material Inventory Turnover",
    owner: "CIA", monitor: "Zou Xingkui (Russel)", achieved2025: 22.58, target2026: 21.24, standard: "Month-end inventory value / daily average material issue value",
    source: "Finance data (Yuniar)",
    improvement: "Material issue mode CKD → SKD, material kit completeness",
    targetByMonth: [23.04, 18.39, 24.13, 27.94, 34.58, 18.08, 16.25, 15.76, 18.63, 26.32, 22.32, 18.74],
    actualByMonth: [23.29, 19.04, 23.79, 26.29, 27.75, 12, 11.3, 15.7, null, null, null, null] },
  { id: "production-cycle", segment: "Factory", name: "Production Cycle",
    owner: "Alvin", monitor: "Fan Langbing", achieved2025: 3.4, target2026: 3, standard: "Assembly 1.72 days, packing ~1.7 days (time to 97% of work order completion)",
    source: "iPlan / BigData report (by work order)", sourceUrl: "https://bigdata.myoas.com/app/5162005194586537987?reportId=1650045624749453313",
    improvement: "Manufacturing L/T: changeover 8H → 6H, assembly+packing completion 16H → 15H",
    targetByMonth: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
    actualByMonth: [3.33, 2.96, 2.86, 2.98, 2.96, 2.86, 2.43, 3.26, null, null, null, null] },
  { id: "finished-goods-turnover", segment: "Factory", name: "Finished Goods Turnover",
    owner: "CIA", monitor: "Zou Xingkui (Russel)", achieved2025: 14.61, target2026: 13.87, standard: "Finished goods inventory / monthly cost of sales",
    source: "Finance data (Yuniar)",
    improvement: "Agent production-sales linked plan, pre-scheduling",
    targetByMonth: [13.13, 20.59, 21.02, 21.41, 20.62, 11.56, 9.64, 11.16, 13.76, 15.81, 15.11, 10.04],
    actualByMonth: [12.24, 18.82, 21.85, 18.12, 23.45, 31.7, 75.9, 72, null, null, null, null] },
];

// CATATAN SUMBER: Aug dari file lain (ID) memuat CKD-pickup 6.6 yang tidak cocok dengan total;
// angka yang dipakai di atas adalah 2.8.

export const totalAnnualTarget = Math.round(e2eStages.reduce((total, stage) => total + stage.target2026, 0) * 100) / 100;

function valuesFor(stage: E2eStage, kind: "target" | "actual") {
  return kind === "target" ? stage.targetByMonth : stage.actualByMonth;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function monthlyTotals(kind: "target" | "actual", stages: E2eStage[] = e2eStages): (number | null)[] {
  return E2E_MONTHS.map((_, monthIndex) => {
    let total = 0;
    for (const stage of stages) {
      const value = valuesFor(stage, kind)[monthIndex];
      if (value === null || value === undefined) return null;
      total += value;
    }
    return round2(total);
  });
}

function latestFilledIndex(values: (number | null)[]): number {
  let latest = -1;
  values.forEach((value, index) => {
    if (value !== null && value !== undefined) latest = index;
  });
  return latest;
}

export function latestMonthIndex(stages: E2eStage[] = e2eStages): number {
  let latest = -1;
  for (let monthIndex = 0; monthIndex < E2E_MONTHS.length; monthIndex += 1) {
    if (stages.every((stage) => stage.actualByMonth[monthIndex] !== null && stage.actualByMonth[monthIndex] !== undefined)) {
      latest = monthIndex;
    }
  }
  return latest;
}

export type E2eStageStatus = "On Target" | "Off Target" | "No Data";

export function stageStatus(stage: E2eStage): E2eStageStatus {
  const monthIndex = latestFilledIndex(stage.actualByMonth);
  if (monthIndex < 0) return "No Data";
  const actual = stage.actualByMonth[monthIndex];
  const target = stage.targetByMonth[monthIndex];
  if (actual === null || actual === undefined || target === null || target === undefined) return "No Data";
  return isOnTarget(actual, target, "lower") ? "On Target" : "Off Target";
}
