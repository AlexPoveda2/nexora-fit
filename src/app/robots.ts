import type { MetadataRoute } from "next";

import { indexable, siteUrl } from "@/shared/infrastructure/site";

// Hasta el lanzamiento, noindex en todos los entornos (incluido prod): el sitio no se anuncia
// todavía. El día del lanzamiento se activa con NEXT_PUBLIC_INDEXABLE=true (guía front §9.5), y
// entonces también se anuncia el sitemap.
export default function robots(): MetadataRoute.Robots {
  if (!indexable) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/mis-planes", "/api/"] },
    sitemap: new URL("/sitemap.xml", siteUrl).href,
  };
}
