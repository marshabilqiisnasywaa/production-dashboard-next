"use client";
import { FollowupBoard } from "@/features/pic-repair/PicRepairFollowup";
import { useIwcPic } from "@/features/iwc/IwcPicContext";

export default function PicIwcFollowup() {
  const { records, updateRecord } = useIwcPic();
  return <FollowupBoard records={records} updateRecord={updateRecord} sourceLabel="IWC Abnormality Log" />;
}
