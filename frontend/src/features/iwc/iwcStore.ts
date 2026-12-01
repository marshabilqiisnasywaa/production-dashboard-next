"use client";
import { useSyncExternalStore } from "react";
import {
  iwcChecklist,
  type IwcChecklistItem,
} from "@/features/iwc/iwcData";

export type IwcChecklistPatch = Partial<Pick<IwcChecklistItem, "status" | "followPoint" | "deadline" | "current">>;

let items: IwcChecklistItem[] = iwcChecklist.map((item) => ({ ...item }));

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getIwcChecklist(): IwcChecklistItem[] {
  return items;
}

export function updateChecklistItem(id: string, patch: IwcChecklistPatch): void {
  items = items.map((item) => (item.id === id ? { ...item, ...patch } : item));
  emit();
}

export function useIwcChecklist(): IwcChecklistItem[] {
  return useSyncExternalStore(subscribe, getIwcChecklist, getIwcChecklist);
}
