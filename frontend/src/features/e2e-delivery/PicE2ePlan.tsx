"use client";
import PicPlan from "@/features/pic-repair/PicPlan";
import { E2E_PIC_NAME } from "@/features/e2e-delivery/E2ePicContext";
import { addE2ePlan, deleteE2ePlan, updateE2ePlan, useE2ePlans } from "@/features/e2e-delivery/e2ePlanStore";

export default function PicE2ePlan() {
  const plans = useE2ePlans();
  return <PicPlan plans={plans} picName={E2E_PIC_NAME} blokDefault="End-to-End" addPlan={addE2ePlan} updatePlan={updateE2ePlan} deletePlan={deleteE2ePlan} />;
}
