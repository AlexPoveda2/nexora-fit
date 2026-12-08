import { NextResponse, type NextRequest } from "next/server";

import { withClientIp } from "@/shared/infrastructure/http/client-ip";
import { loginRedirectFor } from "@/shared/lib/session-routes";

// Lee process.env directo y no env.ts: este archivo corre en el runtime edge en cada petición, y
// no hace falta cargar Zod y volver a validar todo. env.ts ya valida FRONT_PROXY_SECRET y
// TRUSTED_PROXY_HOPS al arrancar (next.config.ts lo importa).
const secret = process.env.FRONT_PROXY_SECRET || undefined;
const trustedHops = Number(process.env.TRUSTED_PROXY_HOPS || 1);

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // /api/v1: corre antes del rewrite de next.config.ts y agrega la IP del visitante y el secreto
  // compartido para que el back cuente los límites por visitante (issue #113). Los encabezados
  // nuevos sí llegan al destino del rewrite externo.
  if (pathname === "/api/v1" || pathname.startsWith("/api/v1/")) {
    return NextResponse.next({
      request: { headers: withClientIp(request.headers, secret, trustedHops) },
    });
  }

  // Páginas con sesión: sin la cookie no hay nada que mostrar, se va directo al login (guía front
  // §5.3). No es seguridad: con la cookie revocada o vencida decide la API (401 → providers.tsx).
  const login = loginRedirectFor(pathname, (name) => request.cookies.has(name));
  if (login) {
    const url = request.nextUrl.clone();
    url.pathname = login;
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

// Next admite un solo middleware: cada regla agrega su ruta aquí. Debe cubrir los prefijos de
// SESSION_GUARDS (shared/lib/session-routes.ts); `:path*` incluye la ruta sin nada después.
export const config = { matcher: ["/api/v1/:path*", "/mis-planes/:path*", "/admin/:path*"] };
