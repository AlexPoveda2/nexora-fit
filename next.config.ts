import type { NextConfig } from "next";

import { env } from "./src/shared/infrastructure/env";
import { sentryIngestOrigin } from "./src/shared/infrastructure/observability/sentry";
import {
  MAGIC_LINK_HEADERS,
  securityHeaders,
} from "./src/shared/infrastructure/security/security-headers";

// El navegador nunca habla directo con el back: todo pasa por /api/v1, que Next reescribe
// hacia API_URL en el server. Así la cookie de sesión no necesita Domain (guía front §3).
// env.ts valida API_URL con Zod: si falta, el build falla aquí con un mensaje claro.
const nextConfig: NextConfig = {
  experimental: {
    // shadcn importa los primitivos desde el paquete "radix-ui" (todos juntos). Sin esto el
    // bundle de la landing arrastraba primitivos que no usa (Toast, Menubar…) y el LCP simulado
    // en celular pasaba de 2,5 s (Lighthouse, TF-13).
    optimizePackageImports: ["radix-ui"],
  },
  // Cabeceras de seguridad (issue #166). Todo menos /api/v1, que trae las del back. Si dos reglas
  // ponen la misma cabecera, gana la última: los enlaces con ?token= van sin Referer.
  async headers() {
    const withToken = [{ type: "query" as const, key: "token" }];
    return [
      {
        source: "/((?!api/v1(?:/|$)).*)",
        headers: securityHeaders({
          dev: process.env.NODE_ENV !== "production",
          hsts: env.RENDER === "true",
          sentryOrigin: sentryIngestOrigin(env.NEXT_PUBLIC_SENTRY_DSN),
        }),
      },
      { source: "/acceder", has: withToken, headers: MAGIC_LINK_HEADERS },
      { source: "/admin/contrasena", has: withToken, headers: MAGIC_LINK_HEADERS },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${env.API_URL}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
