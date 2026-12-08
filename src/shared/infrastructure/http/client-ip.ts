// IP real del visitante para el back (issue #113, back #118 / PR #157). El proxy /api/v1 de Next
// (rewrites de next.config.ts) no agrega la IP del navegador: sin esto, el back vería la IP de
// salida del front para todos y los límites por IP (/access/recover, /access/redeem, Turnstile
// de /orders) se compartirían entre todos los visitantes.

export const CLIENT_IP_HEADER = "x-nexora-client-ip";
export const PROXY_SECRET_HEADER = "x-nexora-proxy-secret";

/**
 * IP del visitante: el **último** valor de `X-Forwarded-For`, que lo agrega el balanceador de
 * Render delante del front. Lo que esté a la izquierda lo puede escribir el navegador y no se
 * mira. `null` si no hay (en local, sin balanceador).
 */
export function clientIpFrom(forwardedFor: string | null): string | null {
  const hops = (forwardedFor ?? "")
    .split(",")
    .map((hop) => hop.trim())
    .filter(Boolean);
  return hops.at(-1) ?? null;
}

/**
 * Encabezados que el proxy manda al back. Los dos encabezados propios se **sobrescriben** siempre:
 * lo que mande el navegador se descarta. Sin secreto configurado no se envía ninguno, y el back
 * usa la IP de la conexión (lo mismo que hoy).
 */
export function withClientIp(requestHeaders: Headers, secret: string | undefined): Headers {
  const headers = new Headers(requestHeaders);
  headers.delete(CLIENT_IP_HEADER);
  headers.delete(PROXY_SECRET_HEADER);

  const ip = clientIpFrom(requestHeaders.get("x-forwarded-for"));
  if (secret && ip) {
    headers.set(CLIENT_IP_HEADER, ip);
    headers.set(PROXY_SECRET_HEADER, secret);
  }
  return headers;
}
