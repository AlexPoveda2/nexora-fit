import { Lock } from "lucide-react";
import Link from "next/link";

import { AppError } from "@/shared/domain/errors";
import { isPurchaseLevel, purchaseLevelLabel } from "@/shared/domain/purchase-levels";
import { buttonVariants } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";

import { checkoutPath, planProductSlug } from "../domain/overview";
import type { LevelName } from "../domain/plan";

import { useOverview } from "./use-overview";

/** 403 `NO_ACCESS`: no lo compró, venció o no existe (la API no distingue, a propósito). */
export function isNoAccess(error: unknown): boolean {
  return error instanceof AppError && error.code === "NO_ACCESS";
}

/**
 * Sin acceso: si el plan se vende (está en «Desbloquea más planes» de /mis-planes), «Desbloquear»
 * lleva a su checkout; si no (personalizado ajeno, slug que no existe), al catálogo.
 *
 * Con `level` (Básico o Intermedio) de un plan del que tiene el otro nivel y nunca este, lo que
 * falta es ese nivel (politicas.md `NIV-1`: cada uno se compra aparte; `GET
 * /me/plans/{slug}/levels/{level}` responde 403): se ofrece comprarlo en el checkout del plan con
 * ese nivel, o en la página del deporte si el overview no dice cuál es el producto.
 */
export function NoAccess({
  slug,
  level,
  heading: Heading = "h1",
}: {
  slug: string;
  level?: LevelName;
  heading?: "h1" | "h2";
}) {
  const overview = useOverview();
  const locked = overview.data?.lockedPlans.find((plan) => plan.slug === slug);
  // Solo si tiene otro nivel de este plan y nunca este (ni lo de antes de los niveles, que da los
  // dos): entonces lo que falta es comprarlo. Si su acceso venció, el texto de siempre.
  const owned = overview.data?.ownedPlans.filter((plan) => plan.slug === slug) ?? [];
  const purchaseLevel =
    isPurchaseLevel(level) &&
    owned.length > 0 &&
    !owned.some((plan) => plan.level === level || plan.level === null)
      ? level
      : null;
  const product = overview.data ? planProductSlug(overview.data, slug) : null;

  let title = "No tienes acceso a este plan";
  let description = locked
    ? `Desbloquea ${locked.name} para ver sus semanas y rutinas.`
    : "Tu acceso venció o este plan no está en tu cuenta.";
  let action = "Desbloquear";
  let href = locked?.unlock ? checkoutPath(locked.unlock.productSlug) : "/#deportes";
  if (purchaseLevel) {
    const label = purchaseLevelLabel(purchaseLevel);
    title = `No tienes el nivel ${label}`;
    description = `Cada nivel se compra aparte. Cómpralo para ver sus semanas y rutinas.`;
    action = `Comprar ${label}`;
    href = product
      ? checkoutPath(product, null, purchaseLevel)
      : `/planes/${encodeURIComponent(slug)}`;
  }

  return (
    <div role="alert" className="flex flex-col items-center gap-2 px-4 py-12 text-center">
      <Lock className="text-muted-foreground size-6" aria-hidden />
      <Heading className="text-xl font-medium">{title}</Heading>
      {overview.isPending ? (
        // Hasta saber si se vende, ni texto ni botón: un clic temprano iría al catálogo y no al
        // checkout.
        <Skeleton className="mt-2 h-11 w-36" />
      ) : (
        <>
          <p className="text-muted-foreground text-sm">{description}</p>
          <Link href={href} className={buttonVariants({ variant: "cta", className: "mt-2" })}>
            {action}
          </Link>
        </>
      )}
    </div>
  );
}
