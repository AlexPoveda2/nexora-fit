import type { ReactNode } from "react";

import { Footer } from "@/shared/ui/footer";
import { Header } from "@/shared/ui/header";

// La barra y el footer son del sitio público (planeación §3.1, §3.10). El área del alumno y
// el panel de admin tienen su propia navegación (HUF-10, HUF-15), con sus propios layouts.
// El footer queda siempre abajo (issue #188): en una página corta (/acceder, /pago/resultado) el
// contenido crece hasta llenar la pantalla en vez de dejar el footer a la mitad. `main` es una
// columna flex para que una página pueda ocupar ese alto con `flex-1`.
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <Header />
      <main className="flex flex-1 flex-col pt-14 md:pt-16">{children}</main>
      <Footer />
    </div>
  );
}
