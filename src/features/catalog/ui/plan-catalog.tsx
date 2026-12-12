import Image from "next/image";
import Link from "next/link";

import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Container } from "@/shared/ui/container";
import { PriceTag } from "@/shared/ui/price-tag";

import type { PlanSummary } from "../domain/catalog";
import { videoCount } from "../domain/landing";
import { formatLevels } from "../domain/levels";
import type { PublicPlan } from "../domain/public-plan";
import { Eyebrow } from "./eyebrow";
import { LevelPanel } from "./level-panel";
import { sportPhoto } from "./sport-photos";

export type PlanOffer = {
  plan: PlanSummary;
  /** Página pública del plan (/plans/{slug}): niveles, temario y equipo. `null` si no llegó. */
  details: PublicPlan | null;
};

// Catálogo de la landing (planeación §3.5): «Elige tu deporte», una tarjeta grande por plan sobre
// fondo `muted`. Cada tarjeta trae foto, cuántos videos tiene, el selector de nivel con lo que
// incluye y la compra. `id="deportes"` es el destino de «Ver planes» y de «Planes» en la barra.
// /pack-completo sigue usando SportCards (tarjetas compactas, sin precio por plan).
export function PlanCatalog({ offers }: { offers: PlanOffer[] }) {
  if (offers.length === 0) return null;
  return (
    <section aria-labelledby="deportes-titulo" id="deportes" className="bg-muted py-16 md:py-24">
      <Container>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Eyebrow className="mb-3">Catálogo</Eyebrow>
            <h2 id="deportes-titulo" className="font-display text-display-2 tracking-[0.01em]">
              Elige tu deporte
            </h2>
          </div>
          <p className="text-muted-foreground max-w-md">
            Cada plan trae dos niveles. Empieza en Básico y, cuando estés listo, sube a Intermedio
            sin pagar de nuevo.
          </p>
        </div>
        <ul className="mt-12 grid gap-6 md:grid-cols-2">
          {offers.map((offer) => (
            <li key={offer.plan.slug}>
              <PlanOfferCard offer={offer} />
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

function PlanOfferCard({ offer: { plan, details } }: { offer: PlanOffer }) {
  const videos = details ? videoCount(details) : null;
  const fallbackPhoto = sportPhoto(plan.sport);

  return (
    <article className="bg-card text-card-foreground flex h-full flex-col overflow-hidden rounded-lg border">
      <div className="bg-negro relative aspect-16/9">
        {plan.imageUrl ? (
          // `unoptimized`: el dominio del bucket de fotos aún no está en images.remotePatterns.
          <Image
            src={plan.imageUrl}
            alt=""
            fill
            unoptimized
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover"
          />
        ) : (
          fallbackPhoto && (
            <Image
              src={fallbackPhoto}
              alt=""
              fill
              placeholder="blur"
              sizes="(min-width: 1152px) 560px, (min-width: 768px) 50vw, 100vw"
              className="object-cover grayscale"
            />
          )
        )}
        {videos ? (
          // Sobre la foto, la capa de texto usa `negro` (VISUAL.md, «La paleta»).
          <Badge className="bg-negro/85 text-blanco absolute top-3 left-3 tracking-wide uppercase">
            {videos === 1 ? "1 video" : `${videos} videos`}
          </Badge>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-5 p-4 md:p-6">
        <div>
          <h3 className="font-display text-display-2 tracking-[0.01em]">{plan.name}</h3>
          <p className="text-muted-foreground mt-1">{plan.tagline}</p>
        </div>

        {details && (
          <LevelPanel
            planName={plan.name}
            levels={details.levels}
            videos={videos}
            equipment={details.equipment}
          />
        )}

        <div className="mt-auto flex flex-col gap-4 border-t pt-5">
          <div className="flex items-end justify-between gap-4">
            {plan.product ? (
              <PriceTag priceCop={plan.product.priceCop} size="sm" />
            ) : (
              <p className="text-muted-foreground">Pronto a la venta</p>
            )}
            {plan.levels.length > 0 && (
              <p className="text-muted-foreground text-right text-sm">
                Incluye {formatLevels(plan.levels)}
              </p>
            )}
          </div>
          {plan.product && (
            <Button asChild variant="cta" size="lg" className="w-full">
              <Link href={`/checkout/${plan.product.slug}`}>
                Quiero este plan<span className="sr-only"> de {plan.name}</span>
              </Link>
            </Button>
          )}
          <Link
            href={`/planes/${plan.slug}`}
            className="inline-flex min-h-11 items-center self-center text-sm font-semibold underline underline-offset-4"
          >
            Ver el plan completo<span className="sr-only"> de {plan.name}</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
