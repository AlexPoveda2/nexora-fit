import { NextResponse, type NextRequest } from "next/server";

import { env } from "@/shared/infrastructure/env";
import { withClientIp } from "@/shared/infrastructure/http/client-ip";

// Corre en el servidor antes del rewrite de /api/v1 (next.config.ts): agrega la IP del visitante
// y el secreto compartido para que el back cuente los límites por visitante (issue #113). Los
// encabezados nuevos sí llegan al destino del rewrite externo.
export function middleware(request: NextRequest) {
  return NextResponse.next({
    request: { headers: withClientIp(request.headers, env.FRONT_PROXY_SECRET) },
  });
}

export const config = { matcher: "/api/v1/:path*" };
