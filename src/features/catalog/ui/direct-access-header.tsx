import Link from "next/link";

import { Button } from "@/shared/ui/button";
import { Container } from "@/shared/ui/container";
import { PriceTag } from "@/shared/ui/price-tag";

import type { DirectAccessOffer } from "../domain/catalog";

type DirectAccessHeaderProps = {
  /** `null` si no está a la venta o si la página se generó sin API (solo en el build). */
  offer: DirectAccessOffer | null;
  /** El catálogo respondió y el acceso directo está inactivo: se dice, sin botón de compra. */
  comingSoon?: boolean;
};

// Encabezado de /acceso-directo (planeación §9.3, paso 1): qué incluye, el precio y la compra.
// Sección oscura con un solo botón rojo, como DirectAccessCta en la landing; aquí el botón ya va
// al checkout. El precio y los días vienen de /catalog. Sin oferta la página sigue existiendo
// (el hero de la landing siempre enlaza aquí), pero sin precio ni botón.
export function DirectAccessHeader({ offer, comingSoon = false }: DirectAccessHeaderProps) {
  return (
    <section
      aria-labelledby="acceso-directo-encabezado"
      className="dark bg-background text-foreground py-16 md:py-24"
    >
      <Container className="flex flex-col items-start gap-6">
        <h1
          id="acceso-directo-encabezado"
          className="font-display text-display-1 tracking-[0.01em]"
        >
          Acceso directo
        </h1>
        <p className="max-w-prose text-lg">
          {offer ? `${offer.accessDays} días de chat directo conmigo` : "Chat directo conmigo"} para
          armar tu plan. Si tomas el plan personalizado, te descuento este valor.
        </p>
        {offer && (
          <>
            <PriceTag priceCop={offer.priceCop} />
            <Button asChild variant="cta" size="lg" className="w-full sm:w-auto">
              <Link href={`/checkout/${offer.slug}`}>Comprar acceso directo</Link>
            </Button>
          </>
        )}
        {!offer && comingSoon && <p className="text-muted-foreground">Pronto a la venta</p>}
      </Container>
    </section>
  );
}
