import type { Metadata } from "next";

import { NewCustomPlanView } from "@/features/admin/custom-plans";

export const metadata: Metadata = { title: "Planes personalizados · Panel · Nexora Fit" };

// Todo se pide en el cliente con la cookie del panel (la API no se llama desde el servidor).
export default function AdminCustomPlansPage() {
  return <NewCustomPlanView />;
}
