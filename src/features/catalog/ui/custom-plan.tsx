import Image from "next/image";
import Link from "next/link";

import { formatCop } from "@/shared/lib/format-cop";
import { Button } from "@/shared/ui/button";
import { Container } from "@/shared/ui/container";

import type { DirectAccessOffer, PlanSummary } from "../domain/catalog";
import { singlePlanPrice } from "../domain/landing";
import { Eyebrow } from "./eyebrow";

import samImage from "@/shared/ui/images/sobre-sam-boxeo-provisional.jpg";

type CustomPlanProps = {
  offer: DirectAccessOffer;
  /** Planes de /catalog: el paso «Plan general» muestra el precio de un deporte suelto. */
  plans: PlanSummary[];
};

// Plan personalizado (planeación §3.8, antes «Acceso directo»): Sam en primera persona, con su
// foto y los 3 pasos para llegar a un plan hecho a la medida. Fondo `muted` entre precios (claro)
// y preguntas (claro). Los montos van en `price`: el rojo vende (VISUAL.md); el del plan
// personalizado no se publica (Sam lo cotiza en el chat), así que ese paso no lleva precio.
// Un solo botón rojo. La foto es provisional (planeación front §8) hasta tener la de Sam.
export function CustomPlan({ offer, plans }: CustomPlanProps) {
  const planPrice = singlePlanPrice(plans);
  const steps = [
    {
      title: "Plan general",
      description: "Arrancas con estructura y conoces el método.",
      price: planPrice
        ? `${planPrice.varies ? "Desde " : ""}${formatCop(planPrice.priceCop)}`
        : null,
    },
    {
      title: "Chat directo",
      description: `${offer.accessDays} días para hablar conmigo: me cuentas tu objetivo y resolvemos dudas.`,
      price: formatCop(offer.priceCop),
    },
    {
      title: "Plan personalizado",
      description:
        "Lo armo solo para ti y te descuento lo que pagaste por el chat. El precio lo vemos juntos.",
      price: null,
    },
  ];

  return (
    <section
      aria-labelledby="plan-personalizado-titulo"
      id="plan-personalizado"
      className="bg-muted py-16 md:py-24"
    >
      <Container className="grid gap-12 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:items-center lg:gap-16">
        <div className="relative mr-3 mb-3 max-w-sm md:max-w-none">
          {/* Marco desplazado detrás de la foto: decorativo. */}
          <div
            aria-hidden
            className="bg-primary absolute inset-0 translate-x-3 translate-y-3 rounded-lg"
          />
          <div className="bg-negro relative aspect-4/5 overflow-hidden rounded-lg">
            <Image
              src={samImage}
              alt="Entrenamiento de boxeo con manoplas"
              fill
              placeholder="blur"
              sizes="(min-width: 1152px) 420px, (min-width: 768px) 40vw, 384px"
              className="object-cover grayscale"
            />
          </div>
        </div>

        <div>
          <Eyebrow className="mb-3">Plan personalizado</Eyebrow>
          <h2
            id="plan-personalizado-titulo"
            className="font-display text-display-1 tracking-[0.01em]"
          >
            ¿Quieres algo a tu medida?
          </h2>
          <p className="text-muted-foreground mt-4 max-w-prose">
            Soy Sam. Si ya entrenas con un plan general y quieres ir más allá, desbloquea un chat
            directo conmigo: revisamos tu objetivo, tu tiempo y tu equipo, y armamos un plan solo
            para ti.
          </p>

          <ol className="mt-8 flex flex-col divide-y border-y">
            {steps.map((step, index) => (
              <li key={step.title} className="flex gap-4 py-4">
                <span
                  aria-hidden
                  className="bg-primary text-primary-foreground flex size-7 shrink-0 items-center justify-center rounded-sm text-sm font-semibold tabular-nums"
                >
                  {index + 1}
                </span>
                <div className="flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <h3 className="font-display text-2xl tracking-[0.01em]">{step.title}</h3>
                    {step.price && (
                      <p className="font-display text-price text-2xl tracking-[0.01em] tabular-nums">
                        {step.price}
                      </p>
                    )}
                  </div>
                  <p className="text-muted-foreground mt-1 text-sm">{step.description}</p>
                </div>
              </li>
            ))}
          </ol>

          <Button asChild variant="cta" size="lg" className="mt-8 w-full sm:w-auto">
            <Link href="/acceso-directo">Hablar con Sam</Link>
          </Button>
        </div>
      </Container>
    </section>
  );
}
