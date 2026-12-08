import { NextResponse, type NextRequest } from "next/server";

import { withClientIp } from "@/shared/infrastructure/http/client-ip";

// Corre en el servidor antes del rewrite de /api/v1 (next.config.ts): agrega la IP del visitante
// y el secreto compartido para que el back cuente los límites por visitante (issue #113). Los
// encabezados nuevos sí llegan al destino del rewrite externo.
//
// Lee process.env directo y no env.ts: este archivo corre en el runtime edge en cada petición a la
// API, y no hace falta cargar Zod y volver a validar todo. env.ts ya valida FRONT_PROXY_SECRET y
// TRUSTED_PROXY_HOPS al arrancar (next.config.ts lo importa).
const secret = process.env.FRONT_PROXY_SECRET || undefined;
const trustedHops = Number(process.env.TRUSTED_PROXY_HOPS || 1);

export function middleware(request: NextRequest) {
  return NextResponse.next({
    request: { headers: withClientIp(request.headers, secret, trustedHops) },
  });
}

export const config = { matcher: "/api/v1/:path*" };
