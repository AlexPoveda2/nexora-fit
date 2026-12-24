// Cabeceras de seguridad de las páginas del front (issue #166; las de la API son del back, #236).
// Se arman aquí y next.config.ts las aplica a todo menos al proxy /api/v1 (esas respuestas
// traen las del back).
//
// La CSP va en dos partes:
// - Enforzada: lo que no depende de terceros (que nadie nos meta en un iframe, sin <base> ni
//   <object> ajenos).
// - Report-Only: la lista completa de orígenes (scripts, iframes, conexiones, medios) y
//   `form-action` (el widget de Wompi corre en nuestra página y no hemos probado PSE ni Nequi).
//   Wompi en producción y el CDN de Bunny del ambiente no se pueden probar en local: hasta
//   verlos sin reportes en un ambiente real, solo avisan en la consola. Con Sentry (issue
//   #186), el origen de ingesta de su DSN va en connect-src.

/** Orígenes de terceros que carga el front (los scripts, en el código que los inserta). */
export const THIRD_PARTY = {
  /** Widget de pago (wompi-payment-widget.ts): script e iframe. */
  wompi: "https://checkout.wompi.co",
  /** Turnstile (turnstile-captcha-provider.ts): script e iframe del desafío. */
  turnstile: "https://challenges.cloudflare.com",
  /** Bunny Stream: HLS y pósters desde el CDN del ambiente; subida por TUS desde el panel. */
  bunnyCdn: "https://*.b-cdn.net",
  bunnyUpload: "https://video.bunnycdn.com",
} as const;

type Options = {
  /** `next dev`: Next usa eval para recargar en caliente. */
  dev: boolean;
  /** Fuera de local (Render): HSTS. En local no, para no fijar HTTPS en localhost. */
  hsts: boolean;
  /** Origen de ingesta de Sentry (`sentryIngestOrigin`), si hay DSN. */
  sentryOrigin?: string;
};

const join = (directives: Record<string, string[]>) =>
  Object.entries(directives)
    .map(([name, sources]) => [name, ...sources].join(" "))
    .join("; ");

/** La CSP que se hace cumplir: nada que dependa de terceros. */
export function enforcedCsp(): string {
  return join({
    "frame-ancestors": ["'none'"],
    "base-uri": ["'self'"],
    "object-src": ["'none'"],
  });
}

/**
 * La CSP completa, en Report-Only. `'unsafe-inline'` en scripts porque Next inyecta los suyos en
 * línea (sin nonce, que obligaría a renderizar todo en el servidor en cada petición); igual impide
 * cargar scripts de orígenes que no están en la lista.
 */
export function reportOnlyCsp({
  dev,
  sentryOrigin,
}: Pick<Options, "dev" | "sentryOrigin">): string {
  return join({
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      ...(dev ? ["'unsafe-eval'"] : []),
      THIRD_PARTY.wompi,
      THIRD_PARTY.turnstile,
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    // Pósters y fotos: URLs que manda la API (hoy, el CDN de Bunny).
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "font-src": ["'self'", "data:"],
    "media-src": ["'self'", "blob:", THIRD_PARTY.bunnyCdn],
    "connect-src": [
      "'self'",
      THIRD_PARTY.bunnyCdn,
      THIRD_PARTY.bunnyUpload,
      THIRD_PARTY.wompi,
      ...(sentryOrigin ? [sentryOrigin] : []),
    ],
    "frame-src": [THIRD_PARTY.wompi, THIRD_PARTY.turnstile],
    // hls.js arma su worker desde un blob.
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "base-uri": ["'self'"],
    "object-src": ["'none'"],
    "form-action": ["'self'"],
  });
}

export type Header = { key: string; value: string };

/** Las de todas las páginas. */
export function securityHeaders(options: Options): Header[] {
  return [
    { key: "Content-Security-Policy", value: enforcedCsp() },
    { key: "Content-Security-Policy-Report-Only", value: reportOnlyCsp(options) },
    // Para navegadores sin frame-ancestors.
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // Nada usa cámara, micrófono ni ubicación. El pago (Payment Request) y la pantalla completa
    // del reproductor quedan como vienen.
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), usb=(), browsing-topics=()",
    },
    ...(options.hsts ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
  ];
}

/**
 * Páginas abiertas desde un enlace con `?token=` (el del alumno en /acceder y el de la contraseña
 * del panel en /admin/contrasena): sin Referer, el token no sale en ninguna petición, ni siquiera a
 * la propia API.
 */
export const MAGIC_LINK_HEADERS: Header[] = [{ key: "Referrer-Policy", value: "no-referrer" }];
