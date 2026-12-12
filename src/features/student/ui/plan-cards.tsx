import { ExternalLink, Hourglass, Lock, MessageCircle, Package } from "lucide-react";
import Link from "next/link";

import { lastMoment } from "@/shared/lib/access-end";
import { formatDate } from "@/shared/lib/format-date";
import { formatMonths } from "@/shared/domain/durations";
import { formatCop } from "@/shared/lib/format-cop";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { buttonVariants } from "@/shared/ui/button";
import { PriceTag } from "@/shared/ui/price-tag";
import { Progress } from "@/shared/ui/progress";

import {
  checkoutPath,
  daysUntil,
  progressLabel,
  progressPercent,
  renewalBadge,
  type CustomPlan,
  type LockedPlan,
  type OwnedPlan,
  type PackUpgrade,
} from "../domain/overview";

// Tarjetas de «Mis planes» (COMPONENTES.md del design system, área del alumno). Sin foto: el
// overview no la trae y, como en SportCards, una tarjeta sin foto queda compacta en vez de dejar
// un bloque gris vacío.

const CARD = "bg-card text-card-foreground flex h-full flex-col gap-4 rounded-lg border p-4 md:p-6";

export const planPath = (slug: string) => `/mis-planes/${encodeURIComponent(slug)}`;

// `expires_at` es exclusivo (el acceso termina justo antes): «Vence el …» y «Vence en N días»
// cuentan hasta el último día en que sirve, como el correo de renovación del back.
const lastDayText = (expiresAt: string) => formatDate(lastMoment(expiresAt));

/** «Escribirle a Sam por WhatsApp» (politicas.md `PER-7`): el enlace sale tal cual de la API. */
function SamWhatsappLink({ url, variant }: { url: string; variant: "default" | "outline" }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(buttonVariants({ variant }), "w-full sm:w-auto")}
    >
      <MessageCircle aria-hidden />
      Escribirle a Sam por WhatsApp
      <ExternalLink className="size-4" aria-hidden />
      <span className="sr-only">(se abre en otra pestaña)</span>
    </a>
  );
}

/**
 * «Tu plan personalizado»: primera tarjeta, a todo el ancho, con borde `cta` de 2 px. Pagado y sin
 * autorizar (politicas.md `PER-5`), «Sam está armando tu plan»: sin «Entrenar» (todavía no hay
 * contenido), con WhatsApp para hablar con él; al autorizarlo le llega un correo.
 */
export function CustomPlanBanner({ plan }: { plan: CustomPlan }) {
  const awaiting = plan.status === "awaiting";
  return (
    <article
      aria-labelledby={`personalizado-${plan.slug}`}
      className={cn(CARD, "border-cta border-2 sm:flex-row sm:items-center sm:justify-between")}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-muted-foreground text-sm font-semibold">Tu plan personalizado</p>
        <h3 id={`personalizado-${plan.slug}`} className="font-display text-display-3 break-words">
          {plan.name}
        </h3>
        {plan.status === "awaiting" ? (
          <>
            <p className="flex items-center gap-1.5 font-medium">
              <Hourglass className="text-warning size-4 shrink-0" aria-hidden />
              Sam está armando tu plan
            </p>
            <p className="text-muted-foreground text-sm">
              {plan.awaitingSince ? `Lo pagaste el ${formatDate(plan.awaitingSince)}. ` : ""}
              Te avisamos por correo cuando esté listo para entrenar; el mes empieza ese día.
            </p>
          </>
        ) : (
          <p className="text-muted-foreground text-sm">Vence el {lastDayText(plan.expiresAt)}</p>
        )}
      </div>
      <div className="flex shrink-0 flex-col gap-2 sm:items-end">
        {awaiting ? null : <TrainLink slug={plan.slug} name={plan.name} />}
        {plan.whatsappUrl ? (
          <SamWhatsappLink url={plan.whatsappUrl} variant={awaiting ? "default" : "outline"} />
        ) : null}
      </div>
    </article>
  );
}

/**
 * Plan comprado: nombre, progreso («5 de 24 días»), vencimiento y «Entrenar». Por renovar (la API
 * manda `renewal` desde 7 días antes): insignia `warning` «Vence en N días» y `cta` «Renovar».
 */
export function PlanCard({ plan }: { plan: OwnedPlan }) {
  const percent = progressPercent(plan.progress);
  const label = progressLabel(plan.progress);
  return (
    <article aria-labelledby={`plan-${plan.slug}`} className={CARD}>
      <div className="flex flex-col items-start gap-2">
        {plan.renewal ? (
          <Badge variant="warning">{renewalBadge(daysUntil(plan.expiresAt, Date.now()))}</Badge>
        ) : null}
        <h3 id={`plan-${plan.slug}`} className="font-display text-display-3 break-words">
          {plan.name}
        </h3>
      </div>
      <div className="flex flex-col gap-2">
        {/* En el tema oscuro `muted` (el fondo de la barra) es el mismo color de la tarjeta: sin
            `bg-secondary`, una barra en 0 % no se ve. */}
        <Progress
          value={percent}
          aria-label={`Avance en ${plan.name}`}
          aria-valuetext={label}
          className="bg-secondary"
        />
        <p className="text-sm tabular-nums">{label}</p>
      </div>
      <p className="text-muted-foreground text-sm">Vence el {lastDayText(plan.expiresAt)}</p>
      <div className="mt-auto flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {plan.renewal ? (
          <Link
            href={checkoutPath(plan.renewal.productSlug, plan.renewal.months)}
            className={cn(buttonVariants({ variant: "cta" }), "w-full sm:w-auto")}
          >
            Renovar<span className="sr-only"> {plan.name}</span>
          </Link>
        ) : null}
        <TrainLink slug={plan.slug} name={plan.name} />
      </div>
    </article>
  );
}

/**
 * «Completa el pack por $ X» (spec `UpgradeCard`): solo si la API manda `pack_upgrade`. El total ya
 * descuenta lo que el alumno pagó por sus planes; el checkout muestra el desglose.
 */
export function UpgradeCard({ upgrade, hasPlans }: { upgrade: PackUpgrade; hasPlans: boolean }) {
  return (
    <article
      aria-labelledby="completa-pack"
      className={cn(CARD, "sm:flex-row sm:items-center sm:justify-between")}
    >
      <div className="flex min-w-0 items-start gap-3">
        <Package className="text-muted-foreground mt-1 size-6 shrink-0" aria-hidden />
        <div className="flex flex-col gap-1">
          <h2 id="completa-pack" className="font-display text-display-3">
            Pack completo
          </h2>
          <p className="text-muted-foreground text-sm">
            {hasPlans
              ? "Todos los planes en uno. El precio ya descuenta lo que pagaste por los tuyos."
              : "Todos los planes en uno."}
            {upgrade.months
              ? ` Acceso por ${formatMonths(upgrade.months)}; al pagar puedes elegir otra duración.`
              : null}
          </p>
        </div>
      </div>
      <Link
        href={checkoutPath(upgrade.productSlug, upgrade.months)}
        className={cn(buttonVariants({ variant: "cta" }), "w-full shrink-0 sm:w-auto")}
      >
        Completa el pack por {formatCop(upgrade.totalCop)}
      </Link>
    </article>
  );
}

/**
 * Plan que no tiene, en gris (spec `LockedPlanCard`): candado, precio y `cta` «Desbloquear», que
 * lleva al checkout de su producto. Si no se vende suelto (`unlock: null`), no hay botón.
 */
export function LockedPlanCard({ plan }: { plan: LockedPlan }) {
  return (
    <article aria-labelledby={`bloqueado-${plan.slug}`} className={cn(CARD, "bg-muted/40")}>
      <div className="text-muted-foreground flex items-center gap-2">
        <Lock className="size-5 shrink-0" aria-hidden />
        <h3 id={`bloqueado-${plan.slug}`} className="font-display text-display-3 break-words">
          {plan.name}
        </h3>
      </div>
      {plan.unlock ? (
        <>
          <PriceTag priceCop={plan.unlock.priceCop} size="sm" />
          <Link
            href={checkoutPath(plan.unlock.productSlug)}
            className={cn(buttonVariants({ variant: "cta" }), "mt-auto w-full")}
          >
            Desbloquear<span className="sr-only"> {plan.name}</span>
          </Link>
        </>
      ) : (
        <p className="text-muted-foreground text-sm">No está a la venta por ahora.</p>
      )}
    </article>
  );
}

function TrainLink({ slug, name, className }: { slug: string; name: string; className?: string }) {
  return (
    <Link
      href={planPath(slug)}
      className={cn(buttonVariants({ variant: "default" }), "w-full sm:w-auto", className)}
    >
      Entrenar<span className="sr-only"> {name}</span>
    </Link>
  );
}
