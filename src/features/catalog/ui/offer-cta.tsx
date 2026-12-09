import Link from "next/link";

import { Button } from "@/shared/ui/button";
import { Container } from "@/shared/ui/container";
import { PriceTag } from "@/shared/ui/price-tag";

import type { ProductRef } from "../domain/catalog";

type OfferCtaProps = {
  title: string;
  product: ProductRef;
  /** Precio tachado que entrega la API (la suma de los 4 planes en el pack). */
  beforeCop?: number;
  /** Texto del botón: verbo + objeto («Comprar pack completo»). */
  action: string;
};

// Cierre de /pack-completo y /acceso-directo: el precio y el botón de compra otra vez al final,
// para que en el celular no haya que volver arriba a comprar. Sección clara con un solo botón `cta`
// («Reglas del rojo» de VISUAL.md del design system; la insignia «Ahorra X %» también es roja).
export function OfferCta({ title, product, beforeCop, action }: OfferCtaProps) {
  return (
    <section aria-labelledby="oferta-titulo" className="bg-muted py-16 md:py-24">
      <Container className="flex flex-col items-start gap-6">
        <h2 id="oferta-titulo" className="font-display text-display-2 tracking-[0.01em]">
          {title}
        </h2>
        <PriceTag priceCop={product.priceCop} beforeCop={beforeCop} />
        <Button asChild variant="cta" size="lg" className="w-full sm:w-auto">
          <Link href={`/checkout/${product.slug}`}>{action}</Link>
        </Button>
      </Container>
    </section>
  );
}
