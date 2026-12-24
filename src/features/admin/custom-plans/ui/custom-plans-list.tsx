"use client";

import { Plus, Sparkles } from "lucide-react";
import Link from "next/link";

import { errorMessage } from "@/shared/lib/error-messages";
import { formatCop } from "@/shared/lib/format-cop";
import { formatDate } from "@/shared/lib/format-date";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table";

import type { CustomPlan } from "../domain/custom-plan";

import { AccessStatusBadge } from "./access-status-badge";
import { AwaitingTray } from "./awaiting-tray";
import { PaymentStatusBadge } from "./payment-status-badge";
import { customPlanPath, NEW_CUSTOM_PLAN_PATH } from "./paths";
import { useCustomPlans } from "./use-custom-plans";

/**
 * /admin/personalizados (TF-54, spec `CustomPlansList`): arriba la bandeja «Por autorizar»
 * (politicas.md `ADM-5`) y después todos los planes personalizados con el estado del pago y del
 * acceso; tabla desde `md` y tarjetas en celular. Cada uno abre su detalle.
 */
export function CustomPlansList() {
  const plans = useCustomPlans();

  return (
    <div className="flex flex-col gap-6 px-4 py-6 lg:px-8 lg:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* En celular, el título ya está en la barra superior de AdminShell. */}
        <h1 className="font-display text-display-2 tracking-[0.01em] max-lg:sr-only">
          Planes personalizados
        </h1>
        <Button asChild variant="cta" className="w-full lg:w-fit">
          <Link href={NEW_CUSTOM_PLAN_PATH}>
            <Plus aria-hidden />
            Nuevo plan personalizado
          </Link>
        </Button>
      </div>
      <AwaitingTray />
      <h2 className="text-xl font-medium">Todos los planes</h2>
      {plans.data === undefined ? (
        plans.isError ? (
          <ErrorState message={errorMessage(plans.error)} onRetry={() => void plans.refetch()} />
        ) : (
          <ListSkeleton />
        )
      ) : plans.data.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="Todavía no hay planes personalizados"
          description="Crea uno para generar su link de pago y armar las rutinas."
        />
      ) : (
        <PlansTable plans={plans.data} />
      )}
    </div>
  );
}

function PlansTable({ plans }: { plans: CustomPlan[] }) {
  return (
    <>
      <ul className="flex flex-col gap-3 md:hidden" aria-label="Planes personalizados">
        {plans.map((plan) => (
          <li key={plan.id}>
            <Link
              href={customPlanPath(plan.id)}
              className="border-border hover:bg-muted/50 flex flex-col gap-1 rounded-lg border p-4 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="font-medium break-words">{plan.name}</p>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <PaymentStatusBadge status={plan.paymentStatus} renewal={plan.renewal} />
                  <AccessStatusBadge status={plan.accessStatus} />
                </div>
              </div>
              <p className="text-muted-foreground text-sm break-all">{studentText(plan)}</p>
              <p className="text-muted-foreground text-sm">
                {formatCop(plan.totalCop)}
                {plan.createdAt ? ` · ${formatDate(plan.createdAt)}` : null}
              </p>
            </Link>
          </li>
        ))}
      </ul>

      <Table containerClassName="hidden rounded-lg border md:block">
        <TableHeader>
          <TableRow>
            <TableHead>Plan</TableHead>
            <TableHead>Alumno</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead>Pago</TableHead>
            <TableHead>Acceso</TableHead>
            <TableHead>Creado</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {plans.map((plan) => (
            <TableRow key={plan.id}>
              <TableCell className="max-w-xs py-0 font-medium" title={plan.name}>
                {/* 44 px de alto: en tableta también se toca con el dedo. */}
                <Link
                  href={customPlanPath(plan.id)}
                  className="flex min-h-11 items-center underline-offset-4 hover:underline focus-visible:underline"
                >
                  <span className="truncate">{plan.name}</span>
                </Link>
              </TableCell>
              <TableCell className="text-muted-foreground">{studentText(plan)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatCop(plan.totalCop)}</TableCell>
              <TableCell>
                <PaymentStatusBadge status={plan.paymentStatus} renewal={plan.renewal} />
              </TableCell>
              <TableCell>
                <AccessStatusBadge status={plan.accessStatus} />
              </TableCell>
              <TableCell className="text-muted-foreground whitespace-nowrap">
                {plan.createdAt ? formatDate(plan.createdAt) : "—"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}

function studentText(plan: CustomPlan) {
  return plan.student ? `${plan.student.name} · ${plan.student.publicId}` : "Alumno borrado";
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy aria-label="Cargando planes personalizados">
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-20 w-full" />
      ))}
    </div>
  );
}
