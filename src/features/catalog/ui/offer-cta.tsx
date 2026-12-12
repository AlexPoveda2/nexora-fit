import Link from "next/link";

import { Button } from "@/shared/ui/button";
import { Container } from "@/shared/ui/container";
import { checkoutHref } from "@/shared/domain/durations";

import type { PackOffer, ProductRef } from "../domain/catalog";

import { ProductPrice } from "./product-price";

type OfferCtaProps = {
  title: string;
  /** En el pack, el tachado es la suma de sus planes que entrega la API. */
  product: ProductRef | PackOffer;
  /** Texto del botón: verbo + objeto («Comprar pack completo»). */
  action: string;
};

// Cierre de /pack-completo y /acceso-directo: el precio y el botón de compra otra vez al final,
// para que en el celular no haya que volver arriba a comprar. Sección clara con un solo botón `cta`
// («Reglas del rojo» de VISUAL.md del design system; la insignia «Ahorra X %» también es roja).
export function OfferCta({ title, product, action }: OfferCtaProps) {
  return (
    <section aria-labelledby="oferta-titulo" className="bg-muted py-16 md:py-24">
      <Container className="flex flex-col items-start gap-6">
        <h2 id="oferta-titulo" className="font-display text-display-2 tracking-[0.01em]">
          {title}
        </h2>
        <ProductPrice product={product} showDurations />
        <Button asChild variant="cta" size="lg" className="w-full sm:w-auto">
          <Link href={checkoutHref(product.slug)}>{action}</Link>
        </Button>
      </Container>
    </section>
  );
}
