import { Lock } from "lucide-react";
import Link from "next/link";

import { AppError } from "@/shared/domain/errors";
import { buttonVariants } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";

import { useOverview } from "./use-overview";

/** 403 `NO_ACCESS`: no lo compró, venció o no existe (la API no distingue, a propósito). */
export function isNoAccess(error: unknown): boolean {
  return error instanceof AppError && error.code === "NO_ACCESS";
}

/**
 * Sin acceso: si el plan se vende (está en «Desbloquea más planes» de /mis-planes), «Desbloquear»
 * lleva a su checkout; si no (personalizado ajeno, slug que no existe), al catálogo.
 */
export function NoAccess({
  slug,
  heading: Heading = "h1",
}: {
  slug: string;
  heading?: "h1" | "h2";
}) {
  const overview = useOverview();
  const locked = overview.data?.lockedPlans.find((plan) => plan.slug === slug);
  const href = locked?.unlock
    ? `/checkout/${encodeURIComponent(locked.unlock.productSlug)}`
    : "/#deportes";
  return (
    <div role="alert" className="flex flex-col items-center gap-2 px-4 py-12 text-center">
      <Lock className="text-muted-foreground size-6" aria-hidden />
      <Heading className="text-xl font-medium">No tienes acceso a este plan</Heading>
      {overview.isPending ? (
        // Hasta saber si se vende, ni texto ni botón: un clic temprano iría al catálogo y no al
        // checkout.
        <Skeleton className="mt-2 h-11 w-36" />
      ) : (
        <>
          <p className="text-muted-foreground text-sm">
            {locked
              ? `Desbloquea ${locked.name} para ver sus semanas y rutinas.`
              : "Tu acceso venció o este plan no está en tu cuenta."}
          </p>
          <Link href={href} className={buttonVariants({ variant: "cta", className: "mt-2" })}>
            Desbloquear
          </Link>
        </>
      )}
    </div>
  );
}
