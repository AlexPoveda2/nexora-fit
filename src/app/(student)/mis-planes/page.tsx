import type { Metadata } from "next";

import { Container } from "@/shared/ui/container";

export const metadata: Metadata = { title: "Mis planes · Nexora Fit" };

// Página mínima para que el layout del alumno (HUF-10) no caiga en 404 al entrar. Los planes del
// alumno (`GET /me/overview`) llegan con HUF-11.
export default function MisPlanesPage() {
  return (
    <Container className="py-8 md:py-12">
      <h1 className="font-display text-display-2 tracking-[0.01em]">Mis planes</h1>
      <p className="text-muted-foreground mt-2">Aquí verás tus planes muy pronto.</p>
    </Container>
  );
}
