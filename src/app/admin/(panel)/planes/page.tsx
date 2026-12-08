import type { Metadata } from "next";

import { PlansList } from "@/features/admin/plans-editor";

export const metadata: Metadata = { title: "Planes · Panel · Nexora Fit" };

export default function PlansPage() {
  return <PlansList />;
}
