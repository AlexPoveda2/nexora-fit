// IP real del visitante para el back (issue #113, back #118 / PR #157). El proxy /api/v1 de Next
// (rewrites de next.config.ts) no agrega la IP del navegador: sin esto, el back vería la IP de
// salida del front para todos y los límites por IP (/access/recover, /access/redeem, Turnstile
// de /orders) se compartirían entre todos los visitantes.

export const CLIENT_IP_HEADER = "x-nexora-client-ip";
export const PROXY_SECRET_HEADER = "x-nexora-proxy-secret";

/**
 * IP del visitante en `X-Forwarded-For`, contada **desde la derecha**: los últimos `trustedHops`
 * valores los agregaron proxies propios delante del front (en Render, su balanceador), así que el
 * valor en esa posición es la IP que se conectó al primero de ellos. Lo que esté más a la
 * izquierda lo puede escribir el navegador y no se mira. Es la misma regla que
 * `TRUSTED_PROXY_HOPS` del back.
 *
 * `null` si hay menos valores que proxies de confianza: la petición no pasó por todos y no se sabe
 * cuál escribió el cliente. En local no hay balanceador, pero Next completa `X-Forwarded-For` con
 * la IP de la conexión, así que llega la del propio equipo.
 */
export function clientIpFrom(forwardedFor: string | null, trustedHops = 1): string | null {
  const hops = (forwardedFor ?? "")
    .split(",")
    .map((hop) => hop.trim())
    .filter(Boolean);
  if (trustedHops < 1 || hops.length < trustedHops) return null;
  return hops[hops.length - trustedHops] ?? null;
}

/**
 * Encabezados que el proxy manda al back. Los dos encabezados propios se **sobrescriben** siempre:
 * lo que mande el navegador se descarta. Sin secreto configurado, o sin IP, no se envía ninguno y
 * el back usa la IP de la conexión (la del front).
 */
export function withClientIp(
  requestHeaders: Headers,
  secret: string | undefined,
  trustedHops = 1,
): Headers {
  const headers = new Headers(requestHeaders);
  headers.delete(CLIENT_IP_HEADER);
  headers.delete(PROXY_SECRET_HEADER);

  const ip = clientIpFrom(requestHeaders.get("x-forwarded-for"), trustedHops);
  if (secret && ip) {
    headers.set(CLIENT_IP_HEADER, ip);
    headers.set(PROXY_SECRET_HEADER, secret);
  }
  return headers;
}
