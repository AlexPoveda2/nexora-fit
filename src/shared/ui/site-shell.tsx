import type { ReactNode } from "react";

import { Header } from "@/shared/ui/header";

/**
 * Armazón del sitio público: la barra arriba, el contenido y el footer que le toque a cada grupo
 * de rutas (completo en el sitio, solo la franja legal en /acceder). El footer queda siempre
 * abajo (issue #188): en una página corta el contenido crece hasta llenar la pantalla en vez de
 * dejar el footer a la mitad. `main` es una columna flex para que una página pueda ocupar ese alto
 * con `flex-1`.
 */
export function SiteShell({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <Header />
      <main className="flex flex-1 flex-col pt-14 md:pt-16">{children}</main>
      {footer}
    </div>
  );
}
