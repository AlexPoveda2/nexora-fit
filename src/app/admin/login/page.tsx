import type { Metadata } from "next";

import { AdminLinkHandler, AdminLoginView } from "@/features/admin/auth";

// El panel es solo para Alex y Sam: sin indexar (guía front §9.5).
export const metadata: Metadata = {
  title: "Entrar al panel · Nexora Fit",
  robots: { index: false, follow: false },
};

type AdminLoginPageProps = { searchParams: Promise<{ token?: string | string[] }> };

/**
 * `/admin/login` pide el enlace al correo; `/admin/login?token=…` es ese enlace, que lleva al
 * código de 6 dígitos (endpoints §10.1).
 */
export default async function AdminLoginPage({ searchParams }: AdminLoginPageProps) {
  const { token } = await searchParams;
  if (typeof token === "string" && token) return <AdminLinkHandler key={token} token={token} />;
  return <AdminLoginView />;
}
