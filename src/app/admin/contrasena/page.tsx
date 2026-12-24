import type { Metadata } from "next";

import { AdminPasswordView } from "@/features/admin/auth";

// Sin indexar, como el resto del panel (guía front §9.5).
export const metadata: Metadata = {
  title: "Tu contraseña del panel · Nexora Fit",
  robots: { index: false, follow: false },
};

type AdminPasswordPageProps = {
  searchParams: Promise<{ token?: string | string[] }>;
};

/**
 * Crear o recuperar la contraseña del panel (politicas.md `ADM-3`): sin token pide el enlace al
 * correo; `/admin/contrasena?token=…` es ese enlace y pide la contraseña nueva. Se usa sin sesión
 * (session-routes.ts la deja pasar).
 */
export default async function AdminPasswordPage({ searchParams }: AdminPasswordPageProps) {
  const { token } = await searchParams;
  const value = typeof token === "string" && token ? token : undefined;
  return <AdminPasswordView key={value ?? "sin-token"} token={value} />;
}
