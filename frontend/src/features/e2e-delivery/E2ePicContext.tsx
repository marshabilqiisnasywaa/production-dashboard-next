"use client";
import type { ReactNode } from "react";
import type { PicRepairRecord } from "@/features/pic-repair/RepairPicContext";
import { registerAreaSeeds, useAreaAbnormalities } from "@/features/abnormality/useAreaAbnormalities";

export const E2E_PIC_NAME = "Rey";

const seedRecords: PicRepairRecord[] = [
  {
    id: "E2E-001",
    date: "08 Oct 2026",
    area: "Finished Goods Turnover",
    sqcdip: "Delivery",
    factor: "Method",
    problem: "[Contoh] Finished Goods Turnover Juli 75.9 hari vs target 9.64 hari",
    reason: "[Contoh] Penjadwalan produksi dan penjualan belum tersambung sehingga stok barang jadi menumpuk",
    impact: "[Contoh] Lead time pengiriman memanjang",
    countermeasure: "[Contoh] Validasi angka perputaran barang jadi dengan finance dan susun rencana pre-scheduling",
    pic: E2E_PIC_NAME,
    dueDate: "2026-10-14",
    status: "Open",
    evidence: "example-fg-jul.jpg",
  },
  {
    id: "E2E-002",
    date: "08 Oct 2026",
    area: "Finished Goods Turnover",
    sqcdip: "Delivery",
    factor: "Method",
    problem: "[Contoh] Finished Goods Turnover Agustus 72.0 hari vs target 11.16 hari",
    reason: "[Contoh] Rencana produksi belum mengikuti permintaan aktual sehingga stok akhir bulan tinggi",
    impact: "[Contoh] Modal kerja tertahan di gudang barang jadi",
    countermeasure: "[Contoh] Selaraskan jadwal produksi dengan permintaan dan percepat pengiriman",
    pic: E2E_PIC_NAME,
    dueDate: "2026-10-15",
    status: "In Progress",
    evidence: "example-fg-aug.jpg",
  },
  {
    id: "E2E-003",
    date: "09 Oct 2026",
    area: "Production Cycle",
    sqcdip: "Delivery",
    factor: "Machine",
    problem: "[Contoh] Production Cycle Agustus 3.26 hari vs target 3.0 hari",
    reason: "[Contoh] Waktu changeover dan penyelesaian assembly-packing belum konsisten",
    impact: "[Contoh] Output work order selesai lebih lambat",
    countermeasure: "[Contoh] Kejar penurunan changeover dan sinkronkan penyelesaian assembly-packing",
    pic: E2E_PIC_NAME,
    dueDate: "2026-10-13",
    status: "Open",
    evidence: "example-cycle-aug.jpg",
  },
  {
    id: "E2E-004",
    date: "09 Oct 2026",
    area: "Finished Goods Turnover",
    sqcdip: "Delivery",
    factor: "Method",
    problem: "[Contoh] Total lead time Juli 104.08 hari vs target 51.19 hari",
    reason: "[Contoh] Lonjakan stok barang jadi mendorong total lead time jauh di atas target bulanan",
    impact: "[Contoh] Full-chain delivery timeliness meleset dari target",
    countermeasure: "[Contoh] Buka war room lintas area dan tetapkan owner perbaikan per tahap",
    pic: E2E_PIC_NAME,
    dueDate: "2026-10-16",
    status: "Open",
    evidence: "example-total-jul.jpg",
  },
];

// Data contoh modul ini dimasukkan ke store bersama supaya terlihat juga oleh Host dan HOD.
registerAreaSeeds("e2e", seedRecords);

// Data tidak disimpan di provider. Provider dipertahankan agar AppShell tidak perlu diubah.
export function E2ePicProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function useE2ePic() {
  return useAreaAbnormalities("e2e", "E2E");
}
