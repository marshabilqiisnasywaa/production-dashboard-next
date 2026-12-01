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

let plans: PicPlan[] = [
  {
    id: "IWC-PLAN-004",
    plan: "Tindak lanjut CCTV dengan Fajrul",
    tanggal: today,
    attachments: [],
    blok: "IWC",
    pic: "Ramdani",
    createdAt: `${dayLabel(today)}, 08.20`,
  },
  {
    id: "IWC-PLAN-003",
    plan: "Konfirmasi MP all sampling dengan Soli",
    tanggal: today,
    attachments: [],
    blok: "IWC",
    pic: "Ramdani",
    createdAt: `${dayLabel(today)}, 08.05`,
  },
  {
    id: "IWC-PLAN-002",
    plan: "Konfirmasi QTT dan warna first shipment dengan Rachel",
    tanggal: today,
    attachments: [],
    blok: "IWC",
    pic: "Ramdani",
    createdAt: `${dayLabel(today)}, 07.45`,
  },
  {
    id: "IWC-PLAN-001",
    plan: "Verifikasi hasil trial SOP oleh leader",
    tanggal: today,
    attachments: [],
    blok: "IWC",
    pic: "Ramdani",
    createdAt: `${dayLabel(today)}, 07.30`,
  },
];
let counter = 4;

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function subscribeIwcPlans(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getIwcPlans(): PicPlan[] {
  return plans;
}

export function addIwcPlan(input: PicPlanInput): PicPlan {
  counter += 1;
  const now = new Date();
  const record: PicPlan = {
    ...input,
    id: `IWC-PLAN-${String(counter).padStart(3, "0")}`,
    createdAt: now.toLocaleString("en-US", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }),
  };
  plans = [record, ...plans];
  emit();
  return record;
}

export function updateIwcPlan(id: string, patch: PicPlanPatch): void {
  plans = plans.map((item) => (item.id === id ? { ...item, ...patch } : item));
  emit();
}

export function deleteIwcPlan(id: string): void {
  plans = plans.filter((item) => item.id !== id);
  emit();
}

export function useIwcPlans(): PicPlan[] {
  return useSyncExternalStore(subscribeIwcPlans, getIwcPlans, getIwcPlans);
}
