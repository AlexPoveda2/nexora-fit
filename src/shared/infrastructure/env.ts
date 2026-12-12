import { z } from "zod";

// Variables de entorno validadas al arrancar (guía front §9.6): si falta o está mal escrita
// una, el build falla aquí en vez de fallar en producción con un error confuso más adelante.
// Solo se declara lo que ya consume el código; cada feature nueva agrega la suya.
const envSchema = z
  .object({
    API_URL: z.url(),
    // Hasta el lanzamiento, noindex en todos los entornos (guía front §9.5). Solo se lee en
    // server components y route handlers (robots.ts), nunca en código de cliente.
    NEXT_PUBLIC_INDEXABLE: z
      .string()
      .optional()
      .transform((value) => value === "true"),
    // Llave pública del sitio en Turnstile. Se valida aquí, en el build, aunque el navegador la
    // lee desde public-env.ts (este archivo valida API_URL, que el navegador no tiene).
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1),
    // Secreto compartido con el back (su FRONT_PROXY_SECRET, mismo valor por ambiente) para que
    // crea la IP del visitante que manda el proxy /api/v1 (middleware.ts, issue #113). Solo
    // servidor: nunca con prefijo NEXT_PUBLIC_. Opcional en local (sin él, el back usa la IP de la
    // conexión); obligatorio en Render, donde sin él todos los visitantes compartirían los límites.
    FRONT_PROXY_SECRET: z
      .string()
      .min(32, "FRONT_PROXY_SECRET debe tener al menos 32 caracteres.")
      .optional(),
    // Cuántos proxies propios hay delante del front y agregan su valor a X-Forwarded-For (en Render,
    // su balanceador: 1). El middleware toma la IP en esa posición contando desde la derecha.
    TRUSTED_PROXY_HOPS: z.coerce.number().int().min(1).default(1),
    // URL pública del sitio, sin barra final (p. ej. https://nexorafit.com): base de las URL
    // absolutas de Open Graph, canonical y sitemap (TF-63). Sin ella se usa RENDER_EXTERNAL_URL
    // (la *.onrender.com que Render define) y, en local, http://localhost:3000.
    NEXT_PUBLIC_SITE_URL: z.url({ protocol: /^https?$/ }).optional(),
    RENDER_EXTERNAL_URL: z.url({ protocol: /^https?$/ }).optional(),
    // Sentry (issue #186): sin DSN no se inicializa. Con DSN, el ambiente (dev o prod) es
    // obligatorio para no mezclar los errores de los dos en el mismo proyecto.
    NEXT_PUBLIC_SENTRY_DSN: z.url({ protocol: /^https$/ }).optional(),
    NEXT_PUBLIC_SENTRY_ENVIRONMENT: z.enum(["dev", "prod"]).optional(),
    // Render define RENDER=true en el build y al correr el servicio.
    RENDER: z.string().optional(),
  })
  .refine((vars) => vars.RENDER !== "true" || vars.FRONT_PROXY_SECRET !== undefined, {
    message: "En Render falta FRONT_PROXY_SECRET (el mismo valor que en el back del ambiente).",
    path: ["FRONT_PROXY_SECRET"],
  })
  .refine(
    (vars) => !vars.NEXT_PUBLIC_SENTRY_DSN || vars.NEXT_PUBLIC_SENTRY_ENVIRONMENT !== undefined,
    {
      message: "Con NEXT_PUBLIC_SENTRY_DSN falta NEXT_PUBLIC_SENTRY_ENVIRONMENT (dev o prod).",
      path: ["NEXT_PUBLIC_SENTRY_ENVIRONMENT"],
    },
  )
  // Indexar con la URL de Render o de localhost en canonical y sitemap sería peor que no indexar.
  .refine((vars) => !vars.NEXT_PUBLIC_INDEXABLE || vars.NEXT_PUBLIC_SITE_URL !== undefined, {
    message: "Con NEXT_PUBLIC_INDEXABLE=true falta NEXT_PUBLIC_SITE_URL (el dominio público).",
    path: ["NEXT_PUBLIC_SITE_URL"],
  });

export const env = envSchema.parse({
  API_URL: process.env.API_URL,
  NEXT_PUBLIC_INDEXABLE: process.env.NEXT_PUBLIC_INDEXABLE,
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
  // "" cuenta como no definida: así una línea vacía en .env no rompe el arranque local.
  FRONT_PROXY_SECRET: process.env.FRONT_PROXY_SECRET || undefined,
  TRUSTED_PROXY_HOPS: process.env.TRUSTED_PROXY_HOPS || undefined,
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
  RENDER_EXTERNAL_URL: process.env.RENDER_EXTERNAL_URL || undefined,
  NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN || undefined,
  NEXT_PUBLIC_SENTRY_ENVIRONMENT: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || undefined,
  RENDER: process.env.RENDER,
});
