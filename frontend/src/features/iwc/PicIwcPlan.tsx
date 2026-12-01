"use client";
import PicPlan from "@/features/pic-repair/PicPlan";
import { IWC_PIC_NAME } from "@/features/iwc/IwcPicContext";
import { addIwcPlan, deleteIwcPlan, updateIwcPlan, useIwcPlans } from "@/features/iwc/iwcPlanStore";

export default function PicIwcPlan() {
  const plans = useIwcPlans();
  return <PicPlan plans={plans} picName={IWC_PIC_NAME} blokDefault="IWC" addPlan={addIwcPlan} updatePlan={updateIwcPlan} deletePlan={deleteIwcPlan} />;
}
