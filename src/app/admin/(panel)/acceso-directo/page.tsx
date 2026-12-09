import type { Metadata } from "next";

import { DirectAccessList } from "@/features/admin/direct-access";

export const metadata: Metadata = { title: "Acceso directo · Panel · Nexora Fit" };

// Todo se pide en el cliente con la cookie del panel (la API no se llama desde el servidor).
export default function AdminDirectAccessPage() {
  return <DirectAccessList />;
}
