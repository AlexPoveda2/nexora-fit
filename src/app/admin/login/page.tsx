import type { Metadata } from "next";

import { AdminLoginView, AdminOtpView, isChallengeId } from "@/features/admin/auth";

// El panel es solo para Alex y Sam: sin indexar (guía front §9.5).
export const metadata: Metadata = {
  title: "Entrar al panel · Nexora Fit",
  robots: { index: false, follow: false },
};

type AdminLoginPageProps = {
  searchParams: Promise<{ desafio?: string | string[] }>;
};

/**
 * Login del panel (endpoints §10.1, politicas.md `ADM-3`): `/admin/login` pide correo y contraseña;
 * `/admin/login?desafio=…` pide el código del mes en un dispositivo sin verificar.
 */
export default async function AdminLoginPage({ searchParams }: AdminLoginPageProps) {
  const { desafio } = await searchParams;
  if (typeof desafio === "string" && isChallengeId(desafio)) {
    return <AdminOtpView key={desafio} challengeId={desafio} />;
  }
  return <AdminLoginView />;
}
