import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/shared/ui/container";

export const metadata: Metadata = { title: "Mi plan · Nexora Fit" };

// Página mínima para que «Entrenar» de /mis-planes no caiga en 404 mientras llega la rutina día a
// día (HUF-13, TF-47), que la reemplaza.
export default function MiPlanPage() {
  return (
    <Container className="flex flex-col gap-4 py-8 md:py-12">
      <h1 className="font-display text-display-2 tracking-[0.01em]">Tu plan</h1>
      <p className="text-muted-foreground">Aquí verás tus semanas y días muy pronto.</p>
      <Link
        href="/mis-planes"
        className="inline-flex min-h-11 w-fit items-center underline underline-offset-4"
      >
        Volver a Mis planes
      </Link>
    </Container>
  );
}
