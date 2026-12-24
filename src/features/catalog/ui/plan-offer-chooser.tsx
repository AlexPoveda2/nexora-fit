"use client";

import Link from "next/link";
import { useState } from "react";

import { checkoutHref } from "@/shared/domain/durations";
import { Button } from "@/shared/ui/button";

import type { LevelName, PlanSummary } from "../domain/catalog";
import { formatLevels } from "../domain/levels";
import type { PublicPlan } from "../domain/public-plan";
import { LevelPanel } from "./level-panel";
import { ProductPrice } from "./product-price";

/**
 * Lo interactivo de la tarjeta de un deporte en la landing: el selector Básico / Intermedio con lo
 * que trae cada nivel, el precio y «Quiero este plan», que lleva el nivel elegido al checkout
 * (`?nivel=`, politicas.md `NIV-1`). Sin elegir, va el primero (Básico), igual que en el checkout.
 */
export function PlanOfferChooser({
  plan,
  details,
  videos,
}: {
  plan: PlanSummary;
  details: PublicPlan | null;
  videos: number | null;
}) {
  const [level, setLevel] = useState<LevelName | undefined>(details?.levels[0]?.level);
  // Solo si el plan tiene ese nivel: el checkout no cotiza uno que no existe.
  const chosen = details?.levels.some((item) => item.level === level) ? level : undefined;

  return (
    <>
      {details && (
        <LevelPanel
          planName={plan.name}
          levels={details.levels}
          videos={videos}
          equipment={details.equipment}
          selected={chosen}
          onSelect={setLevel}
        />
      )}

      <div className="mt-auto flex flex-col gap-4 border-t pt-5">
        <div className="flex items-end justify-between gap-4">
          {plan.product ? (
            <ProductPrice product={plan.product} size="sm" />
          ) : (
            <p className="text-muted-foreground">Pronto a la venta</p>
          )}
          {plan.levels.length > 0 && (
            <p className="text-muted-foreground text-right text-sm">
              {plan.levels.length > 1 ? "Elige" : "Nivel"} {formatLevels(plan.levels)}
            </p>
          )}
        </div>
        {plan.product && (
          <Button asChild variant="cta" size="lg" className="w-full">
            <Link href={checkoutHref(plan.product.slug, null, chosen)}>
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
    </>
  );
}
