import type { Metadata } from "next";

import { KeySearch } from "@/features/admin/keys";

export const metadata: Metadata = { title: "Alumnos · Panel · Nexora Fit" };

// La búsqueda no va en la URL (puede ser un código de acceso): vive en el cliente.
export default function AdminKeysPage() {
  return <KeySearch />;
}
