import type { MetadataRoute } from "next";

import { readOrSkipDuringBuild } from "@/core/build-phase";
import { getServerContainer } from "@/core/server-container";
import { siteUrl } from "@/shared/infrastructure/site";

import { isPendingLegal, LEGAL_DOCUMENTS } from "./(public)/(legal)/legal-documents";

// Con el catálogo, como las páginas que lista: ISR de 5 min (guía §5.1).
export const revalidate = 300;

const url = (path: string) => new URL(path, siteUrl).href;

// Las páginas públicas que se pueden indexar (TF-63). Fuera: checkout, resultado del pago,
// /acceder, el panel y el área del alumno (noindex), y las legales mientras su texto no sea el
// definitivo (legal-documents.ts). robots.txt solo lo anuncia con NEXT_PUBLIC_INDEXABLE=true.
// Sin API en el build, solo las fijas hasta la primera revalidación.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const catalog = await readOrSkipDuringBuild(() => getServerContainer().catalog.getCatalog());
  return [
    { url: url("/") },
    ...(catalog?.plans ?? []).map((plan) => ({ url: url(`/planes/${plan.slug}`) })),
    ...(catalog?.pack ? [{ url: url("/pack-completo") }] : []),
    { url: url("/acceso-directo") },
    ...Object.values(LEGAL_DOCUMENTS)
      .filter((document) => !isPendingLegal(document))
      .map((document) => ({ url: url(document.path) })),
  ];
}
