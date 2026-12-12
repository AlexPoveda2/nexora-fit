// Enlaces del sitio público que comparten la barra, el footer y la landing.

/** Cuenta de Instagram de Sam. PROVISIONAL hasta que Sam la confirme (planeación front §8). */
export const INSTAGRAM_URL = "https://instagram.com/nexorafit";
export const INSTAGRAM_HANDLE = "@nexorafit";

/**
 * Secciones de la landing, en el orden de la página. Llevan `/` delante para que funcionen
 * desde cualquier página pública (el footer y la barra están en todas).
 */
export const LANDING_SECTIONS = [
  { href: "/#como-funciona", label: "Cómo funciona" },
  { href: "/#deportes", label: "Planes" },
  { href: "/#contenido", label: "Contenido" },
  { href: "/#precios", label: "Precios" },
  { href: "/#preguntas-frecuentes", label: "Preguntas" },
] as const;
