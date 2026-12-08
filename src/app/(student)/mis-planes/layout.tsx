import type { Metadata } from "next";
import type { ReactNode } from "react";

import { StudentHeader } from "@/features/access";

// Área del alumno (planeación front §2.2): tema oscuro, su propia barra con el menú de la sesión
// y sin el footer del sitio. Sin indexar. Sin la cookie, middleware.ts ya mandó a /acceder; si la
// API rechaza la sesión, el 401 global (core/providers.tsx) hace lo mismo.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function StudentLayout({ children }: { children: ReactNode }) {
  return (
    <div className="dark bg-background text-foreground min-h-svh">
      <StudentHeader />
      <main>{children}</main>
    </div>
  );
}
