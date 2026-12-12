import { Check } from "lucide-react";
import Link from "next/link";

import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Container } from "@/shared/ui/container";
import { PriceTag } from "@/shared/ui/price-tag";

import type { PackOffer, PlanSummary } from "../domain/catalog";
import { singlePlanPrice } from "../domain/landing";
import { Eyebrow } from "./eyebrow";

const SINGLE_PERKS = [
  "Todos los niveles del deporte",
  "Videos de técnica y rutinas escritas",
  "Entras con tu código desde el celular o el PC",
];

const PACK_PERKS = [
  "Boxeo, calistenia, running y gimnasio",
  "Todos los niveles de cada deporte",
  "Un solo pago y un solo código",
];

// Precios (landing): un deporte suelto contra el pack. La tarjeta del pack es la superficie roja
// de la landing («Pack completo», la única sección roja, VISUAL.md): todo en blanco encima y el
// botón `default` en oscuro (blanco con texto negro), nunca rojo sobre rojo. La tarjeta del
// deporte no lleva botón rojo: baja al catálogo, donde cada plan tiene su compra.
// Los precios salen de /catalog: el del deporte es el menor de los planes a la venta («Desde» si
// no todos cuestan lo mismo); el tachado del pack es `fullPriceCop` de la API.
export function Pricing({ plans, pack }: { plans: PlanSummary[]; pack: PackOffer | null }) {
  const single = singlePlanPrice(plans);
  if (!single && !pack) return null;

  return (
    <section aria-labelledby="precios-titulo" id="precios" className="py-16 md:py-24">
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <Eyebrow className="mb-3 justify-center">Precios</Eyebrow>
          <h2 id="precios-titulo" className="font-display text-display-1 tracking-[0.01em]">
            Un pago. Acceso al instante.
          </h2>
          <p className="text-muted-foreground mt-4 text-lg">
            Sin mensualidades: pagas una vez y recibes tu código de acceso en pantalla y en tu
            correo.
          </p>
        </div>

        <ul
          className={cn(
            "mx-auto mt-12 grid max-w-4xl gap-6",
            single && pack && "md:grid-cols-2 md:items-stretch",
          )}
        >
          {single && (
            <li className="bg-card text-card-foreground flex flex-col gap-6 rounded-lg border p-6 md:p-8">
              <div>
                <p className="text-muted-foreground text-sm font-semibold tracking-wide uppercase">
                  Un deporte
                </p>
                <h3 className="font-display text-display-3 mt-1 tracking-[0.01em]">
                  El que tú elijas
                </h3>
              </div>
              <div>
                {single.varies && <p className="text-muted-foreground text-sm">Desde</p>}
                <PriceTag priceCop={single.priceCop} />
              </div>
              <Perks items={SINGLE_PERKS} />
              <Button asChild variant="outline" size="lg" className="mt-auto w-full">
                <Link href="/#deportes">Elegir mi deporte</Link>
              </Button>
            </li>
          )}
          {pack && (
            <li className="bg-cta text-cta-foreground flex flex-col gap-6 rounded-lg p-6 md:p-8">
              <div>
                <Badge className="bg-cta-foreground text-cta tracking-wide uppercase">
                  Mejor opción
                </Badge>
                <h3 className="font-display text-display-3 mt-3 tracking-[0.01em]">
                  Pack completo
                </h3>
              </div>
              <PriceTag priceCop={pack.priceCop} beforeCop={pack.fullPriceCop} tone="on-cta" />
              <Perks items={PACK_PERKS} />
              <div className="mt-auto flex flex-col items-center gap-2">
                {/* Anillo de foco blanco y opaco: el de por defecto (al 50 %) no se ve sobre el rojo. */}
                <Button asChild size="lg" className="dark focus-visible:ring-cta-foreground w-full">
                  <Link href={`/checkout/${pack.slug}`}>Comprar pack completo</Link>
                </Button>
                <Link
                  href="/pack-completo"
                  className="focus-visible:outline-cta-foreground inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
                >
                  Qué incluye el pack
                </Link>
              </div>
            </li>
          )}
        </ul>
      </Container>
    </section>
  );
}

function Perks({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {items.map((item) => (
        <li key={item} className="flex gap-2">
          <Check aria-hidden className="mt-0.5 size-5 shrink-0" />
          {item}
        </li>
      ))}
    </ul>
  );
}
