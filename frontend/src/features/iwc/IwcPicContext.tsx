"use client";
import type { ReactNode } from "react";
import type { PicRepairRecord } from "@/features/pic-repair/RepairPicContext";
import { registerAreaSeeds, useAreaAbnormalities } from "@/features/abnormality/useAreaAbnormalities";

export const IWC_PIC_NAME = "Ramdani";

const seedRecords: PicRepairRecord[] = [
  {
    id: "IWC-001",
    date: "15 Jul 2026",
    area: "Material",
    sqcdip: "-",
    factor: "Material",
    problem: "Molding Z2 NG sementara 367/711 (51%)",
    reason: "[Contoh] Defect molding pada sub main mic sejak trial awal.",
    impact: "-",
    countermeasure: "Pemilahan molding masalah sub main mic (temporary sorting)",
    pic: "Afdhal",
    dueDate: "2026-07-15",
    status: "In Progress",
    evidence: "-",
  },
  {
    id: "IWC-002",
    date: "15 Jul 2026",
    area: "Material",
    sqcdip: "-",
    factor: "Method",
    problem: "Airtightness top cover NG sementara 16/327 (4.8%)",
    reason: "[Contoh] Parameter proses top cover belum stabil pada unit awal.",
    impact: "-",
    countermeasure: "Pemilahan top cover airtightness (temporary sorting)",
    pic: "Afdhal",
    dueDate: "2026-07-15",
    status: "In Progress",
    evidence: "-",
  },
  {
    id: "IWC-003",
    date: "15 Jul 2026",
    area: "Methode",
    sqcdip: "-",
    factor: "Method",
    problem: "CCTV belum mengarah ke stasiun pemasangan battery cover",
    reason: "[Contoh] Posisi CCTV belum disesuaikan dengan layout stasiun baru.",
    impact: "-",
    countermeasure: "[Contoh] Arahkan CCTV ke stasiun pemasangan battery cover dan verifikasi ulang.",
    pic: "Fajrul",
    dueDate: "2026-07-15",
    status: "Open",
    evidence: "-",
  },
  {
    id: "IWC-004",
    date: "15 Jul 2026",
    area: "Environment",
    sqcdip: "-",
    factor: "Environment",
    problem: "Line 503 belum siap: ESD, perlindungan baret/gompal, dan temuan inspeksi 5S belum semua diperbaiki",
    reason: "[Contoh] Line masih dalam proses building di 503.",
    impact: "-",
    countermeasure: "[Contoh] Selesaikan temuan ESD, perlindungan baret/gompal, dan 5S sebelum trial.",
    pic: "Dian P",
    dueDate: "2026-07-16",
    status: "Open",
    evidence: "-",
  },
];

registerAreaSeeds("iwc", seedRecords);

export function IwcPicProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function useIwcPic() {
  return useAreaAbnormalities("iwc", "IWC");
}
