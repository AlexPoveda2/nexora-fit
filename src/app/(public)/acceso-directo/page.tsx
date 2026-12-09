import type { Metadata } from "next";

import { readOrSkipDuringBuild } from "@/core/build-phase";
import { getServerContainer } from "@/core/server-container";
import {
  CustomPlanDiscount,
  DirectAccessHeader,
  DirectAccessSteps,
  OfferCta,
} from "@/features/catalog";

import { publicPageMetadata } from "../page-metadata";

// Precio y días del acceso directo con ISR de 5 min (planeación front §2.1, guía §5.1).
export const revalidate = 300;

const title = "Acceso directo · Nexora Fit";
const description =
  "Chat directo con Sam para armar tu plan. Si tomas el plan personalizado, te descuenta lo que pagaste.";

export const metadata: Metadata = publicPageMetadata({
  title,
  description,
  path: "/acceso-directo",
});

// Página del acceso directo (planeación §9.3 y §9.4): qué incluye y su precio, cómo funciona,
// el descuento en el plan personalizado y la compra al final. Sin acceso directo a la venta
// (`null`) la página no responde 404, porque el hero de la landing siempre enlaza aquí: dice
// "Pronto a la venta" y no ofrece la compra. Si el build corre sin API (readOrSkipDuringBuild)
// se genera sin precio ni días y la primera revalidación la completa.
export default async function DirectAccessPage() {
  const catalog = await readOrSkipDuringBuild(() => getServerContainer().catalog.getCatalog());
  const offer = catalog?.directAccess ?? null;

  return (
    <>
      <DirectAccessHeader offer={offer} comingSoon={catalog !== null && offer === null} />
      <DirectAccessSteps accessDays={offer?.accessDays ?? null} />
      <CustomPlanDiscount />
      {offer && (
        <OfferCta title="Hablemos de tu plan" product={offer} action="Comprar acceso directo" />
      )}
    </>
  );
}
