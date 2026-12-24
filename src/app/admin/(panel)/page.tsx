import type { Metadata } from "next";

import { DashboardView } from "@/features/admin/dashboard";

export const metadata: Metadata = { title: "Dashboard · Panel · Nexora Fit" };

// Las ventas se piden en el cliente con la cookie del panel (la API no se llama desde el servidor).
export default function AdminHomePage() {
  return <DashboardView />;
}
