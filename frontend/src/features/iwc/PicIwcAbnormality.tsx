"use client";
import { AbnormalityBoard } from "@/features/pic-repair/PicAbnormality";
import { IWC_PIC_NAME, useIwcPic } from "@/features/iwc/IwcPicContext";

export default function PicIwcAbnormality() {
  const { records, addRecord } = useIwcPic();
  return <AbnormalityBoard records={records} addRecord={addRecord} picName={IWC_PIC_NAME} areaOptions={["Man", "Machine", "Material", "Material Pre assembly", "Methode", "Environment", "Trial"]} />;
}
