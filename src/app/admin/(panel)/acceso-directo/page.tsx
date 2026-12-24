import type { Metadata } from "next";

import { StudentAccessView } from "@/features/admin/keys";

export const metadata: Metadata = { title: "Acceso directo · Panel · Nexora Fit" };

// Todo se pide en el cliente con la cookie del panel (la API no se llama desde el servidor).
export default function AdminDirectAccessPage() {
  return <StudentAccessView />;
}
