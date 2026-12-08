import type { Metadata } from "next";

import {
  AdminLinkHandler,
  AdminLoginView,
  AdminOtpView,
  isChallengeId,
} from "@/features/admin/auth";

// El panel es solo para Alex y Sam: sin indexar (guía front §9.5).
export const metadata: Metadata = {
  title: "Entrar al panel · Nexora Fit",
  robots: { index: false, follow: false },
};

type AdminLoginPageProps = {
  searchParams: Promise<{ token?: string | string[]; desafio?: string | string[] }>;
};

/**
 * Los tres pasos del login del panel (endpoints §10.1): `/admin/login` pide el enlace al correo;
 * `/admin/login?token=…` es ese enlace, que envía el código; `/admin/login?desafio=…` pide el
 * código de 6 dígitos.
 */
export default async function AdminLoginPage({ searchParams }: AdminLoginPageProps) {
  const { token, desafio } = await searchParams;
  if (typeof token === "string" && token) return <AdminLinkHandler key={token} token={token} />;
  if (typeof desafio === "string" && isChallengeId(desafio)) {
    return <AdminOtpView key={desafio} challengeId={desafio} />;
  }
  return <AdminLoginView />;
}
