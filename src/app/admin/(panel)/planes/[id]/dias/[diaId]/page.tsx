import type { Metadata } from "next";

import { DayEditorView } from "@/features/admin/plans-editor";

type DayPageProps = { params: Promise<{ id: string; diaId: string }> };

export const metadata: Metadata = { title: "Editor de día · Panel · Nexora Fit" };

// Igual que el árbol: el día sale del plan que se pide en el cliente con la cookie del panel.
export default async function DayPage({ params }: DayPageProps) {
  const { id, diaId } = await params;
  return <DayEditorView planId={id} dayId={diaId} />;
}
