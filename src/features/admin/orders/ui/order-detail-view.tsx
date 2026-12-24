"use client";

import { FileQuestion, TriangleAlert } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { formatCop } from "@/shared/lib/format-cop";
import { lastMoment } from "@/shared/lib/access-end";
import { formatDate, formatDateTime } from "@/shared/lib/format-date";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";

import {
  entitlementText,
  ORDER_STATUS_LABEL,
  orderPrice,
  productText,
  type OrderDetail,
  type OrderEntitlement,
} from "../domain/order";

import { BackLink } from "./back-link";
import { OrderActions } from "./order-actions";
import { ordersListHref } from "./list-return";
import { OrderStatusBadge } from "./order-status-badge";
import { keyPath, ORDERS_PATH } from "./paths";
import { useOrder } from "./use-orders";
import { WompiEvents } from "./wompi-events";

// Un id mal escrito en la URL responde 422 (FastAPI valida el UUID): también «no existe».
const isMissingOrder = (error: unknown) =>
  error instanceof AppError && (error.code === "NOT_FOUND" || error.code === "VALIDATION_ERROR");

/**
 * /admin/ordenes/[id] (TF-59, spec `OrderDetail`): referencia e insignia de estado, los datos en un
 * `dl` de dos columnas desde `md`, los accesos que dio la orden y los eventos de Wompi.
 */
export function OrderDetailView({ id }: { id: string }) {
  const order = useOrder(id);

  return (
    <div className="flex flex-col gap-4 px-4 py-6 lg:px-8 lg:py-10">
      {/* Vuelve a la lista como estaba (filtros y página), si se vino de ahí. */}
      <BackLink href={ordersListHref()}>Ventas</BackLink>
      {/* Lo ya cargado manda: un refetch fallido en segundo plano no tapa la orden. */}
      {order.data ? (
        <DetailContent order={order.data} />
      ) : order.isPending || order.isFetching ? (
        <DetailSkeleton />
      ) : isMissingOrder(order.error) ? (
        <EmptyState
          icon={FileQuestion}
          title="Esta orden no existe"
          action={
            <Button asChild variant="outline">
              <Link href={ORDERS_PATH}>Ver las órdenes</Link>
            </Button>
          }
        />
      ) : (
        <ErrorState message={errorMessage(order.error)} onRetry={() => void order.refetch()} />
      )}
    </div>
  );
}

function DetailContent({ order }: { order: OrderDetail }) {
  return (
    <div className="flex w-full max-w-4xl flex-col gap-8">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <OrderStatusBadge status={order.status} />
          {order.paymentLink ? <Badge variant="outline">Link de pago</Badge> : null}
        </div>
        <h1 className="font-mono text-2xl font-semibold break-all md:text-3xl">
          {order.reference}
        </h1>
        <p className="text-muted-foreground">
          {productText(order)} · {formatCop(order.amountCop)}
        </p>
      </header>

      {order.amountMismatch ? (
        <div role="alert" className="border-danger flex gap-3 rounded-lg border p-4">
          <TriangleAlert className="text-danger size-5 shrink-0" aria-hidden />
          <p className="text-sm">
            Wompi cobró un monto distinto al de la orden. Revisa la transacción en el panel de Wompi
            antes de dar o quitar accesos.
          </p>
        </div>
      ) : null}

      {order.voidedAt ? (
        <div className="border-border flex flex-col gap-1 rounded-lg border p-4 text-sm">
          <p className="font-medium">
            {order.status ? ORDER_STATUS_LABEL[order.status] : "Anulada"} el{" "}
            {formatDateTime(order.voidedAt)}
          </p>
          {order.voidReason ? <p className="break-words">Motivo: {order.voidReason}</p> : null}
        </div>
      ) : null}

      <section aria-labelledby="datos-titulo" className="flex flex-col gap-3">
        <h2 id="datos-titulo" className="text-xl font-medium">
          Datos de la orden
        </h2>
        <dl className="grid gap-x-8 gap-y-4 md:grid-cols-2">
          <Fact term="Producto">{productText(order)}</Fact>
          <Fact term="Cobrado">
            {formatCop(order.amountCop)}
            {order.creditCop > 0 ? (
              <span className="text-muted-foreground">
                {" "}
                (crédito de {formatCop(order.creditCop)})
              </span>
            ) : null}
          </Fact>
          {order.levelDiscountCop > 0 ? (
            <Fact term="Descuento por subir de nivel">
              {formatCop(order.levelDiscountCop)}
              <span className="text-muted-foreground">
                {" "}
                (precio {formatCop(orderPrice(order))})
              </span>
            </Fact>
          ) : null}
          <Fact term="Comprador">
            <span className="flex flex-col">
              {order.name ? <span>{order.name}</span> : null}
              <span className="[overflow-wrap:anywhere]">{order.email}</span>
              {order.whatsapp ? <span>WhatsApp {order.whatsapp}</span> : null}
            </span>
          </Fact>
          <Fact term="Alumno">
            {order.key ? (
              <Link
                href={keyPath(order.key.id)}
                className="inline-flex min-h-11 items-center font-medium underline underline-offset-4 hover:no-underline"
              >
                {order.key.name} · <span className="ml-1 font-mono">{order.key.publicId}</span>
              </Link>
            ) : (
              "Sin código de acceso todavía"
            )}
          </Fact>
          <Fact term="Creada">{formatDateTime(order.createdAt)}</Fact>
          <Fact term="Pagada">{order.approvedAt ? formatDateTime(order.approvedAt) : "—"}</Fact>
          <Fact term="Duración del acceso">
            {order.accessDays !== null ? `${order.accessDays} días` : "—"}
          </Fact>
          <Fact term="Correo con el código">
            {order.accessEmailSentAt
              ? `Enviado el ${formatDateTime(order.accessEmailSentAt)}`
              : "No enviado"}
          </Fact>
          <Fact term="Términos aceptados">Versión {order.acceptedTermsVersion}</Fact>
          {order.paymentLink ? (
            <Fact term="Link de pago">
              {order.paymentLinkUrl ? (
                <span className="flex flex-col">
                  <span className="font-mono text-sm [overflow-wrap:anywhere]">
                    {order.paymentLinkUrl}
                  </span>
                  {order.paymentLinkExpiresAt ? (
                    <span className="text-muted-foreground text-sm">
                      Vence el {formatDateTime(order.paymentLinkExpiresAt)}
                    </span>
                  ) : null}
                </span>
              ) : (
                "Ya no se puede pagar"
              )}
            </Fact>
          ) : null}
        </dl>
      </section>

      <section aria-labelledby="accesos-titulo" className="flex flex-col gap-3">
        <h2 id="accesos-titulo" className="text-xl font-medium">
          Accesos que dio
        </h2>
        {order.entitlements.length === 0 ? (
          <p className="text-muted-foreground text-sm">Esta orden no dio accesos.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {order.entitlements.map((entitlement) => (
              <EntitlementRow key={entitlement.id} entitlement={entitlement} />
            ))}
          </ul>
        )}
      </section>

      <WompiEvents events={order.wompiEvents} total={order.wompiEventsTotal} />

      <OrderActions order={order} />
    </div>
  );
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-muted-foreground text-sm">{term}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

function EntitlementRow({ entitlement }: { entitlement: OrderEntitlement }) {
  return (
    <li className="border-border flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border px-4 py-3">
      <span className="font-medium">{entitlementText(entitlement)}</span>
      <span className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm">
        {/* `ends_at` es exclusivo: se muestra el último día en que sirve, como en Alumnos. */}
        {formatDate(entitlement.startsAt)} – {formatDate(lastMoment(entitlement.endsAt))}
        {entitlement.revoked ? <Badge variant="neutral">Revocado</Badge> : null}
      </span>
    </li>
  );
}

function DetailSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-4" aria-busy aria-label="Cargando la orden">
      <Skeleton className="h-6 w-24" />
      <Skeleton className="h-10 w-56" />
      <Skeleton className="h-40 w-full max-w-4xl" />
      <Skeleton className="h-24 w-full max-w-4xl" />
    </div>
  );
}
