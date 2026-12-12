import type { ReactNode } from "react";

import { Footer } from "@/shared/ui/footer";
import { SiteShell } from "@/shared/ui/site-shell";

// /acceder: la misma barra del sitio, pero el footer es solo la franja legal. Es una vista para
// entrar con el código: la marca y las secciones de la landing sobran (pedido de Alex, 12 dic).
export default function AccessLayout({ children }: { children: ReactNode }) {
  return <SiteShell footer={<Footer variant="legal" />}>{children}</SiteShell>;
}
