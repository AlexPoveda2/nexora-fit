import type { Metadata } from "next";

import { SITE_IMAGE_ALT, SITE_IMAGE_SIZE } from "../site-image";

// Una página que define su propio `openGraph` ya no hereda la imagen de opengraph-image.tsx
// (Next reemplaza el objeto entero): sin foto propia, se pone explícita. `?v=` se sube al cambiar
// la imagen: WhatsApp, Instagram y X guardan la vista previa por URL.
const SITE_IMAGE = { url: "/opengraph-image?v=1", ...SITE_IMAGE_SIZE, alt: SITE_IMAGE_ALT };

type PublicPage = {
  title: string;
  description: string;
  /** Ruta canónica, p. ej. `/pack-completo`. Se vuelve absoluta con `metadataBase` (layout raíz). */
  path: string;
  /** Foto para Open Graph (la que entrega la API); sin ella, la del sitio (`opengraph-image.tsx`). */
  imageUrl?: string | null;
};

/**
 * Metadata de una página pública indexable (TF-63, guía front §9.5): título, descripción,
 * canonical y Open Graph, para que el link compartido en Instagram o WhatsApp se vea bien.
 */
export function publicPageMetadata({ title, description, path, imageUrl }: PublicPage): Metadata {
  const images = [imageUrl ? { url: imageUrl } : SITE_IMAGE];
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      siteName: "Nexora Fit",
      type: "website",
      locale: "es_CO",
      images,
    },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
