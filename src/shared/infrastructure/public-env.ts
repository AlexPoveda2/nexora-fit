// Variables NEXT_PUBLIC_* que necesita el código del navegador. Next las incrusta en el bundle al
// compilar solo si se leen con su nombre literal, y aquí no se puede importar env.ts (valida
// API_URL, que en el navegador no existe). La validación de que no falten la hace env.ts en el
// build (next.config.ts lo importa).
export const publicEnv = {
  turnstileSiteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "",
  // Sentry (issue #186): el DSN es público por diseño (va en el JS del navegador). Vacío = sin
  // Sentry. El ambiente separa dev de prod en el mismo proyecto.
  sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN ?? "",
  sentryEnvironment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? "",
};
