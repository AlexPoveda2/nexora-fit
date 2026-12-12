import type { Metadata } from "next";

import { AccessView, MagicLinkHandler } from "@/features/access";

// Página interactiva (guía front §5.1): el formulario vive en el cliente. Sin indexar: no tiene
// nada para buscadores.
export const metadata: Metadata = {
  title: "Ya tengo código · Nexora Fit",
  robots: { index: false, follow: false },
};

type AccederPageProps = { searchParams: Promise<{ token?: string | string[] }> };

/** `/acceder` entra con el código; `/acceder?token=…` es el enlace del correo (planeación §5.6). */
export default async function AccederPage({ searchParams }: AccederPageProps) {
  const { token } = await searchParams;
  if (typeof token === "string" && token) return <MagicLinkHandler key={token} token={token} />;
  return <AccessView />;
}
