"use client";
import { FollowupBoard } from "@/features/pic-repair/PicRepairFollowup";
import { useE2ePic } from "@/features/e2e-delivery/E2ePicContext";

export default function PicE2eFollowup() {
  const { records, updateRecord } = useE2ePic();
  return <FollowupBoard records={records} updateRecord={updateRecord} sourceLabel="End-to-End Abnormality Log" />;
}
