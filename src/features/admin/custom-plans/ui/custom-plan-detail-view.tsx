"use client";

import { CalendarPlus, FileQuestion, LoaderCircle, PenLine, RefreshCw } from "lucide-react";
import Link from "next/link";

import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { lastMoment } from "@/shared/lib/access-end";
import { formatDate, formatDateTime } from "@/shared/lib/format-date";
import { Button, buttonVariants } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { FieldError } from "@/shared/ui/field-error";
import { Skeleton } from "@/shared/ui/skeleton";

import {
  canRenewLink,
  canRenewPlan,
  daysWaiting,
  waitingLabel,
  editorPath,
  renewBlock,
  renewBlockMessage,
  type CustomPlan,
} from "../domain/custom-plan";

import { BackLink } from "./back-link";
import { PaymentBreakdown } from "./payment-breakdown";
import { PaymentLinkPanel } from "./payment-link-panel";
import { AccessStatusBadge } from "./access-status-badge";
import { AuthorizeAccessButton } from "./authorize-access-button";
import { PaymentStatusBadge } from "./payment-status-badge";
import { CUSTOM_PLANS_PATH } from "./paths";
import { useCustomPlan, useRenewPaymentLink } from "./use-custom-plans";

// Un id mal escrito en la URL responde 422 (FastAPI valida el UUID): también «no existe».
const isMissingPlan = (error: unknown) =>
  error instanceof AppError && (error.code === "NOT_FOUND" || error.code === "VALIDATION_ERROR");

/**
 * /admin/personalizados/[id] (TF-54): estado del pago, desglose, el link con «Copiar link de pago»
 * (o «Generar nuevo link» si venció, o «Renovar el plan» si ya está pagado) y el enlace al editor
 * de rutinas.
 */
export function CustomPlanDetailView({ id }: { id: string }) {
  const plan = useCustomPlan(id);

  return (
    <div className="flex flex-col gap-4 px-4 py-6 lg:px-8 lg:py-10">
      <BackLink />
      {/* Lo ya cargado manda: un refetch fallido en segundo plano no tapa el link. */}
      {plan.data ? (
        <DetailContent plan={plan.data} />
      ) : plan.isPending ? (
        <DetailSkeleton />
      ) : isMissingPlan(plan.error) ? (
        <EmptyState
          icon={FileQuestion}
          title="Este plan personalizado no existe"
          action={
            <Button asChild variant="outline">
              <Link href={CUSTOM_PLANS_PATH}>Ver los planes personalizados</Link>
            </Button>
          }
        />
      ) : (
        <ErrorState message={errorMessage(plan.error)} onRetry={() => void plan.refetch()} />
      )}
    </div>
  );
}

function DetailContent({ plan }: { plan: CustomPlan }) {
  return (
    <div className="flex w-full max-w-md flex-col gap-6">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          <PaymentStatusBadge status={plan.paymentStatus} renewal={plan.renewal} />
          <AccessStatusBadge status={plan.accessStatus} />
        </div>
        <h1 className="font-display text-display-2 tracking-[0.01em] break-words">{plan.name}</h1>
        {plan.student ? (
          <p className="text-muted-foreground flex flex-col text-sm">
            <span>
              {plan.student.name} · <span className="font-mono">{plan.student.publicId}</span>
            </span>
            <span className="[overflow-wrap:anywhere]">{plan.student.email}</span>
          </p>
        ) : (
          <p className="text-muted-foreground text-sm">
            El código de acceso del alumno ya no existe.
          </p>
        )}
      </header>

      <section
        aria-labelledby="personalizado-pago"
        className="border-border flex flex-col gap-5 rounded-lg border p-4 sm:p-6"
      >
        <h2 id="personalizado-pago" className="text-xl font-medium">
          Pago
        </h2>
        <PaymentBreakdown plan={plan} />
        <PaymentState plan={plan} />
      </section>

      {plan.accessStatus ? <AccessSection plan={plan} /> : null}

      <Link
        href={editorPath(plan.id)}
        className={buttonVariants({ variant: "outline", className: "w-full sm:w-fit" })}
      >
        <PenLine aria-hidden />
        Armar las rutinas
      </Link>

      <p className="text-muted-foreground text-xs">
        {plan.createdAt ? `Creado el ${formatDate(plan.createdAt)}` : null}
        {plan.createdAt && plan.orderReference ? " · " : null}
        {plan.orderReference ? (
          <>
            Orden <span className="font-mono">{plan.orderReference}</span>
          </>
        ) : null}
      </p>
    </div>
  );
}

/**
 * El acceso del alumno (politicas.md `PER-3` a `PER-5`): pagado y esperando, «Autorizar acceso»
 * cuando la rutina esté lista; activo, hasta cuándo; vencido, desde cuándo.
 */
function AccessSection({ plan }: { plan: CustomPlan }) {
  return (
    <section
      aria-labelledby="personalizado-acceso"
      className="border-border flex flex-col gap-4 rounded-lg border p-4 sm:p-6"
    >
      <h2 id="personalizado-acceso" className="text-xl font-medium">
        Acceso
      </h2>
      {plan.accessStatus === "awaiting_authorization" ? (
        <>
          <p className="text-sm">
            {plan.awaitingSince
              ? `${waitingLabel(daysWaiting(plan.awaitingSince, Date.now()))}. `
              : null}
            El alumno ve «Sam está armando tu plan» y todavía no puede entrar. Cuando la rutina esté
            lista, autoriza el acceso: su mes empieza ese día.
          </p>
          <AuthorizeAccessButton plan={plan} className="w-full sm:w-fit" />
        </>
      ) : plan.accessStatus === "active" ? (
        <p className="text-sm">
          El alumno ya puede entrar
          {plan.accessExpiresAt ? ` hasta el ${formatDate(lastMoment(plan.accessExpiresAt))}` : ""}.
        </p>
      ) : (
        <p className="text-sm">
          El acceso venció
          {plan.accessExpiresAt ? ` el ${formatDate(lastMoment(plan.accessExpiresAt))}` : ""}.
        </p>
      )}
    </section>
  );
}

/** Lo que se puede hacer con el link según el estado del pago. */
function PaymentState({ plan }: { plan: CustomPlan }) {
  if (plan.paymentLinkUrl) {
    return (
      <PaymentLinkPanel
        url={plan.paymentLinkUrl}
        expiresAt={plan.paymentLinkExpiresAt}
        renewalDays={plan.renewal ? plan.accessDays : undefined}
      />
    );
  }
  if (canRenewPlan(plan)) return <RenewPlan planId={plan.id} />;
  // El link de renovación venció sin pago: se genera otro, igual de renovación.
  if (plan.renewal && canRenewLink(plan)) return <RenewPlan planId={plan.id} expired />;
  if (plan.paymentStatus === "approved") return <p className="text-sm">Pagado.</p>;
  if (canRenewLink(plan)) {
    return <RenewLink planId={plan.id} expired={plan.paymentStatus === "expired"} />;
  }
  return null;
}

/** El mensaje del error al generar el link: el motivo del 409 o el error genérico. */
function useRenewError(renew: ReturnType<typeof useRenewPaymentLink>): string | null {
  const block = renew.isError ? renewBlock(renew.error) : null;
  return block
    ? renewBlockMessage(block, block.renewableAt ? formatDateTime(block.renewableAt) : null)
    : renew.isError
      ? errorMessage(renew.error)
      : null;
}

/**
 * «Renovar el plan» (politicas.md `PER-9`): un link nuevo por el precio del plan. Los días que suma
 * los dice el link ya generado: son los del plan en ese momento.
 */
function RenewPlan({ planId, expired = false }: { planId: string; expired?: boolean }) {
  const renew = useRenewPaymentLink(planId);
  const error = useRenewError(renew);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        {expired ? "El link de renovación venció sin pago." : "Pagado."} Para renovarlo, genera un
        link nuevo y envíaselo al alumno: al pagarlo, los días se suman a su vencimiento, sin volver
        a autorizar.
      </p>
      <Button
        type="button"
        variant="outline"
        className="w-full sm:w-fit"
        disabled={renew.isPending}
        onClick={() => renew.mutate()}
        aria-describedby={error ? "personalizado-renovar-error" : undefined}
      >
        {renew.isPending ? (
          <>
            <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
            Generando el link…
          </>
        ) : (
          <>
            <CalendarPlus aria-hidden />
            Renovar el plan
          </>
        )}
      </Button>
      {error ? <FieldError id="personalizado-renovar-error">{error}</FieldError> : null}
    </div>
  );
}

function RenewLink({ planId, expired }: { planId: string; expired: boolean }) {
  const renew = useRenewPaymentLink(planId);
  const error = useRenewError(renew);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        {expired ? "El link venció sin pago." : "Este link ya no se puede pagar."} Genera otro para
        enviárselo al alumno.
      </p>
      {/* Uno de los dos rojos del panel (VISUAL.md, «Reglas del rojo»). */}
      <Button
        type="button"
        variant="cta"
        className="w-full sm:w-fit"
        disabled={renew.isPending}
        onClick={() => renew.mutate()}
      >
        {renew.isPending ? (
          <>
            <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
            Generando el link…
          </>
        ) : (
          <>
            <RefreshCw aria-hidden />
            Generar nuevo link
          </>
        )}
      </Button>
      {error ? <FieldError id="personalizado-renovar-error">{error}</FieldError> : null}
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="flex w-full max-w-md flex-col gap-4" aria-busy aria-label="Cargando el plan">
      <Skeleton className="h-6 w-28" />
      <Skeleton className="h-10 w-3/4" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
