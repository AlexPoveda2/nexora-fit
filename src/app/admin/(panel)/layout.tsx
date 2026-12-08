import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AdminShell } from "@/features/admin/auth";

// Panel de admin (planeación front §2.3): todo lo que no es el login va dentro de AdminShell.
// Sin la cookie nxf_admin, middleware.ts ya mandó a /admin/login; si la API rechaza la sesión
// (vence a las 12 h), el 401 global (core/providers.tsx) hace lo mismo. Sin indexar.
export const metadata: Metadata = {
  title: "Panel · Nexora Fit",
  robots: { index: false, follow: false },
};

export default function AdminPanelLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
