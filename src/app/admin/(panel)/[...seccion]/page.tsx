import { Construction } from "lucide-react";
import { notFound } from "next/navigation";

import { isAdminSection } from "@/features/admin/auth";
import { EmptyState } from "@/shared/ui/empty-state";

type PendingSectionProps = { params: Promise<{ seccion: string[] }> };

// Secciones del panel que todavía no tienen página (cada una llega con su historia): se ven
// dentro de AdminShell, con la navegación, en vez del 404 del sitio. Una ruta propia (p. ej.
// /admin/videos) gana sobre esta. Lo que no es una sección del panel sigue siendo 404.
export default async function PendingSectionPage({ params }: PendingSectionProps) {
  const { seccion } = await params;
  if (!isAdminSection(`/admin/${seccion.join("/")}`)) notFound();
  return (
    <EmptyState
      icon={Construction}
      title="Esta sección todavía no está lista"
      description="Mientras tanto, usa las otras secciones del panel."
    />
  );
}
