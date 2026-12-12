import {
  enforcedCsp,
  MAGIC_LINK_HEADERS,
  reportOnlyCsp,
  securityHeaders,
  THIRD_PARTY,
} from "./security-headers";

const header = (headers: { key: string; value: string }[], key: string) =>
  headers.find((h) => h.key === key)?.value;

it("la CSP enforzada no deja meter el sitio en un iframe ni cambiar <base> u <object>", () => {
  expect(enforcedCsp()).toBe("frame-ancestors 'none'; base-uri 'self'; object-src 'none'");
});

it("la CSP Report-Only lista Wompi, Turnstile y Bunny; eval solo en desarrollo", () => {
  const prod = reportOnlyCsp({ dev: false });
  expect(prod).toContain(
    `script-src 'self' 'unsafe-inline' ${THIRD_PARTY.wompi} ${THIRD_PARTY.turnstile}`,
  );
  expect(prod).toContain(`frame-src ${THIRD_PARTY.wompi} ${THIRD_PARTY.turnstile}`);
  expect(prod).toContain(`media-src 'self' blob: ${THIRD_PARTY.bunnyCdn}`);
  expect(prod).toContain("worker-src 'self' blob:");
  expect(prod).toContain("form-action 'self'");
  expect(prod).not.toContain("unsafe-eval");
  expect(reportOnlyCsp({ dev: true })).toContain("'unsafe-eval'");
});

it("connect-src incluye el origen de Sentry solo si hay DSN", () => {
  const origin = "https://o1.ingest.us.sentry.io";
  const connectSrc = (csp: string) => csp.split("; ").find((d) => d.startsWith("connect-src"));

  expect(connectSrc(reportOnlyCsp({ dev: false, sentryOrigin: origin }))).toContain(origin);
  expect(connectSrc(reportOnlyCsp({ dev: false }))).not.toContain("sentry");
});

it("las de todas las páginas; HSTS solo fuera de local", () => {
  const local = securityHeaders({ dev: false, hsts: false });
  expect(header(local, "X-Content-Type-Options")).toBe("nosniff");
  expect(header(local, "X-Frame-Options")).toBe("DENY");
  expect(header(local, "Referrer-Policy")).toBe("strict-origin-when-cross-origin");
  expect(header(local, "Permissions-Policy")).toContain("camera=()");
  expect(header(local, "Strict-Transport-Security")).toBeUndefined();
  expect(header(securityHeaders({ dev: false, hsts: true }), "Strict-Transport-Security")).toBe(
    "max-age=31536000",
  );
});

it("los enlaces con ?token= no mandan Referer", () => {
  expect(header(MAGIC_LINK_HEADERS, "Referrer-Policy")).toBe("no-referrer");
});
