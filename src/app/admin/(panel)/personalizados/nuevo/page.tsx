import type { Metadata } from "next";

import { NewCustomPlanView } from "@/features/admin/custom-plans";

export const metadata: Metadata = { title: "Nuevo plan personalizado · Panel · Nexora Fit" };

export default function NewCustomPlanPage() {
  return <NewCustomPlanView />;
}
