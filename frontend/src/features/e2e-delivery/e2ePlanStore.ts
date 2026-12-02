"use client";
import { useSyncExternalStore } from "react";
import type { PicPlan, PicPlanInput, PicPlanPatch } from "@/features/pic-repair/picPlanStore";

function toIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function dayLabel(iso: string): string {
  const tanggal = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(tanggal.getTime())) return iso;
  return tanggal.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
}

const today = toIso(new Date());
const yesterday = toIso(new Date(Date.now() - 86400000));

let plans: PicPlan[] = [
  {
    id: "E2E-PLAN-004",
    plan: "Validasi angka perputaran barang jadi dengan finance",
    tanggal: today,
    attachments: [],
    blok: "End-to-End",
    pic: "Rey",
    createdAt: `${dayLabel(today)}, 08.20`,
  },
  {
    id: "E2E-PLAN-003",
    plan: "Update aktual lead time bulan berjalan per tahap",
    tanggal: today,
    attachments: [],
    blok: "End-to-End",
    pic: "Rey",
    createdAt: `${dayLabel(today)}, 08.05`,
  },
  {
    id: "E2E-PLAN-002",
    plan: "Cek data CKD buka WO di iPlan",
    tanggal: today,
    attachments: [],
    blok: "End-to-End",
    pic: "Rey",
    createdAt: `${dayLabel(today)}, 07.45`,
  },
  {
    id: "E2E-PLAN-001",
    plan: "Koordinasi data bea cukai dengan tim clearance",
    tanggal: yesterday,
    attachments: [],
    blok: "End-to-End",
    pic: "Rey",
    createdAt: `${dayLabel(yesterday)}, 07.35`,
  },
];
let counter = 4;

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function subscribeE2ePlans(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getE2ePlans(): PicPlan[] {
  return plans;
}

export function addE2ePlan(input: PicPlanInput): PicPlan {
  counter += 1;
  const now = new Date();
  const record: PicPlan = {
    ...input,
    id: `E2E-PLAN-${String(counter).padStart(3, "0")}`,
    createdAt: now.toLocaleString("en-US", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }),
  };
  plans = [record, ...plans];
  emit();
  return record;
}

export function updateE2ePlan(id: string, patch: PicPlanPatch): void {
  plans = plans.map((item) => (item.id === id ? { ...item, ...patch } : item));
  emit();
}

export function deleteE2ePlan(id: string): void {
  plans = plans.filter((item) => item.id !== id);
  emit();
}

export function useE2ePlans(): PicPlan[] {
  return useSyncExternalStore(subscribeE2ePlans, getE2ePlans, getE2ePlans);
}
