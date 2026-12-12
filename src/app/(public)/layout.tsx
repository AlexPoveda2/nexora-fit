import type { ReactNode } from "react";

import { Footer } from "@/shared/ui/footer";
import { SiteShell } from "@/shared/ui/site-shell";

// La barra y el footer son del sitio público (planeación §3.1, §3.10). El área del alumno y
// el panel de admin tienen su propia navegación (HUF-10, HUF-15), con sus propios layouts;
// /acceder vive en el grupo (acceso), con solo la franja legal del footer.
export default function PublicLayout({ children }: { children: ReactNode }) {
  return <SiteShell footer={<Footer />}>{children}</SiteShell>;
}
