import type { Metadata } from "next";

import { PlanEditorView } from "@/features/admin/plans-editor";

type PlanPageProps = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Editor de plan · Panel · Nexora Fit" };

// El árbol se pide en el cliente con la cookie del panel (la API no se llama desde el servidor).
export default async function PlanPage({ params }: PlanPageProps) {
  const { id } = await params;
  return <PlanEditorView id={id} />;
}
