import type { Metadata } from "next";

import { AccessView } from "@/features/access";

// Página interactiva (guía front §5.1): el formulario vive en el cliente. Sin indexar: no tiene
// nada para buscadores.
export const metadata: Metadata = {
  title: "Ya tengo código · Nexora Fit",
  robots: { index: false, follow: false },
};

export default function AccederPage() {
  return <AccessView />;
}
