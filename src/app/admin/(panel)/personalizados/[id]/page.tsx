import type { Metadata } from "next";

import { CustomPlanDetailView } from "@/features/admin/custom-plans";

type CustomPlanPageProps = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Plan personalizado · Panel · Nexora Fit" };

// El plan se pide en el cliente con la cookie del panel (la API no se llama desde el servidor).
export default async function CustomPlanPage({ params }: CustomPlanPageProps) {
  const { id } = await params;
  return <CustomPlanDetailView id={id} />;
}
