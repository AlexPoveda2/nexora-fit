// Variables NEXT_PUBLIC_* que necesita el código del navegador. Next las incrusta en el bundle al
// compilar solo si se leen con su nombre literal, y aquí no se puede importar env.ts (valida
// API_URL, que en el navegador no existe). La validación de que no falten la hace env.ts en el
// build (next.config.ts lo importa).
export const publicEnv = {
  turnstileSiteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "",
};
