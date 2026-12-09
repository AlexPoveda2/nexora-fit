import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { readOrSkipDuringBuild } from "@/core/build-phase";
import { getServerContainer } from "@/core/server-container";
import { Includes, OfferCta, PackBanner, SportCards } from "@/features/catalog";

import { publicPageMetadata } from "../page-metadata";

// Precio del pack con ISR de 5 min (planeación front §2.1, guía §5.1).
export const revalidate = 300;

const title = "Pack completo · Nexora Fit";
const description = "Boxeo, calistenia, running y gimnasio, con sus dos niveles, en un solo pago.";

export const metadata: Metadata = publicPageMetadata({
  title,
  description,
  path: "/pack-completo",
});

// Página del pack (planeación §2 y §3.6): el bloque rojo del pack como encabezado, los 4
// deportes que incluye (cada uno lleva a su página, sin su precio suelto), qué incluye cada plan y la compra al final.
// Sin pack a la venta (`null`) la página no existe. Si el build corre sin API
// (readOrSkipDuringBuild) se genera sin precios y la primera revalidación la completa.
export default async function PackPage() {
  const catalog = await readOrSkipDuringBuild(() => getServerContainer().catalog.getCatalog());
  if (catalog && !catalog.pack) notFound();
  const pack = catalog?.pack ?? null;

  return (
    <>
      {pack ? (
        <PackBanner pack={pack} headingLevel={1} />
      ) : (
        <h1 className="sr-only">Pack completo</h1>
      )}
      {catalog && (
        <SportCards plans={catalog.plans} title="Los deportes del pack" showPrices={false} />
      )}
      <Includes />
      {pack && (
        <OfferCta
          title="Empieza hoy con todo"
          product={pack}
          beforeCop={pack.fullPriceCop}
          action="Comprar pack completo"
        />
      )}
    </>
  );
}
