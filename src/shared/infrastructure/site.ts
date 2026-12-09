import { env } from "./env";

// Datos del sitio para metadata, robots.ts y sitemap.ts (TF-63). Solo servidor: lee env.ts.

/**
 * Base de las URL absolutas (Open Graph, canonical, sitemap). Solo el origen: una ruta en la
 * variable haría que canonical (que la conserva) y sitemap (que no) no coincidan. En local,
 * para otro puerto, se fija NEXT_PUBLIC_SITE_URL.
 */
export const siteUrl = new URL(
  new URL(env.NEXT_PUBLIC_SITE_URL ?? env.RENDER_EXTERNAL_URL ?? "http://localhost:3000").origin,
);

/** Hasta el lanzamiento, nada se indexa (guía front §9.5). */
export const indexable = env.NEXT_PUBLIC_INDEXABLE;
