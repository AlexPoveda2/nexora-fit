import { ChevronLeft, ChevronRight, TriangleAlert } from "lucide-react";
import Link from "next/link";

import { useListScroll } from "@/features/admin/auth";
import { formatCop } from "@/shared/lib/format-cop";
import { formatDateTime } from "@/shared/lib/format-date";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table";

import type { OrdersPage } from "../application/ports";
import { buyerText, orderDate, productText, type OrderSummary } from "../domain/order";
import { ORDERS_PAGE_SIZE, pageCount, pageRange } from "../domain/order-filters";

import { OrderStatusBadge } from "./order-status-badge";
import { orderPath } from "./paths";

type OrdersTableProps = {
  page: OrdersPage;
  /** Búsqueda, filtros y página: al cambiar, el cuadro vuelve arriba (o adonde quedó esa vista). */
  view: string;
  /** Se ve la página anterior mientras llega la nueva. */
  stale: boolean;
  onPageChange: (page: number) => void;
};

/**
 * Spec `OrdersTable` (listas del panel): tabla desde `md` y tarjetas en celular; cada orden lleva a
 * su detalle. La fecha es la de pago o, si no se pagó, la de creación (la misma del inicio).
 *
 * La lista va en un cuadro que llena el alto que le queda a la pantalla y se desplaza solo (con el
 * encabezado de la tabla fijo); la paginación queda debajo, siempre a la vista. Otra búsqueda,
 * filtro o página se lee desde arriba; al volver del detalle, el cuadro queda donde estaba.
 */
export function OrdersTable({ page, view, stale, onPageChange }: OrdersTableProps) {
  const box = useListScroll(view);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3" aria-busy={stale}>
      <div className={cn("flex min-h-0 flex-1 flex-col transition-opacity", stale && "opacity-60")}>
        <ul
          ref={box}
          className="divide-border min-h-0 flex-1 divide-y overflow-y-auto overscroll-contain rounded-lg border md:hidden"
          aria-label="Órdenes"
        >
          {page.items.map((order) => (
            <li key={order.id}>
              <Link
                href={orderPath(order.id)}
                className="hover:bg-muted/50 flex flex-col gap-1 p-4 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 font-medium break-words">{buyerText(order)}</p>
                  <OrderStatusBadge status={order.status} />
                </div>
                <p className="text-muted-foreground text-sm">
                  {productText(order)} · {formatCop(order.amountCop)}
                </p>
                <p className="text-muted-foreground text-sm">
                  <span className="font-mono">{order.reference}</span>
                  {` · ${formatDateTime(orderDate(order))}`}
                </p>
                <ReviewMark order={order} />
              </Link>
            </li>
          ))}
        </ul>

        <Table
          containerRef={box}
          containerClassName="hidden min-h-0 flex-1 overflow-auto overscroll-contain rounded-lg border md:block"
        >
          <TableHeader className="sticky top-0 z-10">
            <TableRow>
              <TableHead>Referencia</TableHead>
              <TableHead>Alumno</TableHead>
              <TableHead>Producto</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Fecha</TableHead>
              <TableHead className="text-right">Monto</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.items.map((order) => (
              <TableRow key={order.id}>
                <TableCell className="py-0">
                  {/* 44 px de alto: en tableta también se toca con el dedo. */}
                  <Link
                    href={orderPath(order.id)}
                    className="flex min-h-11 items-center font-mono underline-offset-4 hover:underline focus-visible:underline"
                  >
                    {order.reference}
                  </Link>
                </TableCell>
                <TableCell className="max-w-48 truncate" title={order.email}>
                  {buyerText(order)}
                </TableCell>
                <TableCell
                  className="text-muted-foreground max-w-48 truncate"
                  title={productText(order)}
                >
                  {productText(order)}
                </TableCell>
                <TableCell>
                  <span className="flex flex-wrap gap-1">
                    <OrderStatusBadge status={order.status} />
                    <ReviewMark order={order} />
                  </span>
                </TableCell>
                <TableCell className="text-muted-foreground whitespace-nowrap">
                  {formatDateTime(orderDate(order))}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCop(order.amountCop)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Pagination page={page} disabled={stale} onPageChange={onPageChange} />
    </div>
  );
}

/** Wompi cobró otro monto: soporte tiene que revisarla. */
function ReviewMark({ order }: { order: OrderSummary }) {
  if (!order.amountMismatch) return null;
  return (
    <Badge variant="danger">
      <TriangleAlert aria-hidden />
      Revisar monto
    </Badge>
  );
}

/** Mientras llega otra página, los botones esperan: la que se ve es la anterior. */
function Pagination({
  page,
  disabled,
  onPageChange,
}: Omit<OrdersTableProps, "stale" | "view"> & {
  disabled: boolean;
}) {
  const pages = pageCount(page.total, page.pageSize || ORDERS_PAGE_SIZE);
  const range = pageRange(page.page, page.pageSize, page.items.length, page.total);
  return (
    <nav aria-label="Páginas" className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-muted-foreground text-sm" aria-live="polite">
        {range ? `${range.from}–${range.to} de ${range.total}` : null}
      </p>
      {pages > 1 ? (
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={disabled || page.page <= 1}
            onClick={() => onPageChange(page.page - 1)}
          >
            <ChevronLeft aria-hidden />
            Anterior
          </Button>
          <Button
            variant="outline"
            disabled={disabled || page.page >= pages}
            onClick={() => onPageChange(page.page + 1)}
          >
            Siguiente
            <ChevronRight aria-hidden />
          </Button>
        </div>
      ) : null}
    </nav>
  );
}
