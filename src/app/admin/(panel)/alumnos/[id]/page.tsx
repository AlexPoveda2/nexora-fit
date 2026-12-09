import type { Metadata } from "next";

import { KeyDetailView } from "@/features/admin/keys";

type KeyPageProps = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Alumno · Panel · Nexora Fit" };

// El detalle se pide en el cliente con la cookie del panel (la API no se llama desde el servidor).
export default async function KeyPage({ params }: KeyPageProps) {
  const { id } = await params;
  return <KeyDetailView id={id} />;
}
