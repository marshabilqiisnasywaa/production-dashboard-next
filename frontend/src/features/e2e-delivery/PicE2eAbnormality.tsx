"use client";
import { AbnormalityBoard } from "@/features/pic-repair/PicAbnormality";
import { E2E_PIC_NAME, useE2ePic } from "@/features/e2e-delivery/E2ePicContext";

export default function PicE2eAbnormality() {
  const { records, addRecord } = useE2ePic();
  return <AbnormalityBoard records={records} addRecord={addRecord} picName={E2E_PIC_NAME} areaOptions={["CKD WO → Warehouse", "Warehouse → Pickup", "Pickup → Port", "Port → Customs", "Customs → Factory", "Raw Material Turnover", "Production Cycle", "Finished Goods Turnover"]} />;
}
