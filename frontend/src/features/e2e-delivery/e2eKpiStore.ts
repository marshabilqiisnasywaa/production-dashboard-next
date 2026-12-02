"use client";
import { useSyncExternalStore } from "react";
import { E2E_MONTHS, e2eStages, type E2eStage } from "@/features/e2e-delivery/e2eDeliveryData";

export type E2eActualByStage = Record<string, (number | null)[]>;

function initialActuals(): E2eActualByStage {
  const seed: E2eActualByStage = {};
  for (const stage of e2eStages) {
    seed[stage.id] = [...stage.actualByMonth];
  }
  return seed;
}

function emptyMonths(): (number | null)[] {
  return E2E_MONTHS.map(() => null);
}

let actualByStage: E2eActualByStage = initialActuals();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function subscribeE2eActuals(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getE2eActuals(): E2eActualByStage {
  return actualByStage;
}

export function setE2eActual(stageId: string, monthIndex: number, value: number | null): void {
  if (monthIndex < 0 || monthIndex >= E2E_MONTHS.length) return;
  const next = [...(actualByStage[stageId] ?? emptyMonths())];
  next[monthIndex] = value;
  actualByStage = { ...actualByStage, [stageId]: next };
  emit();
}

export function useE2eActuals(): E2eActualByStage {
  return useSyncExternalStore(subscribeE2eActuals, getE2eActuals, getE2eActuals);
}

export function withE2eActuals(actuals: E2eActualByStage): E2eStage[] {
  return e2eStages.map((stage) => ({
    ...stage,
    actualByMonth: actuals[stage.id] ?? stage.actualByMonth,
  }));
}
