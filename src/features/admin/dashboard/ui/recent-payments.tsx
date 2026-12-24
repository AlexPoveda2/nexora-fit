import { Receipt } from "lucide-react";
import Link from "next/link";

import { formatCop } from "@/shared/lib/format-cop";
import { formatDateTime } from "@/shared/lib/format-date";
import { EmptyState } from "@/shared/ui/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table";

import { payerText, type RecentPayment } from "../domain/sales-summary";

import { orderPath, ORDERS_PATH } from "./paths";

/**
 * Spec `RecentPayments` (listas del panel): los 10 últimos pagos aprobados. Tabla desde `md` y
 * tarjetas en celular; cada pago lleva al detalle de su orden. Las fechas, en hora de Colombia.
 */
export function RecentPayments({ payments }: { payments: RecentPayment[] }) {
  return (
    <section aria-labelledby="pagos-titulo" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h2 id="pagos-titulo" className="text-xl font-medium">
          Últimos pagos
        </h2>
        <Link
          href={ORDERS_PATH}
          className="flex min-h-11 items-center text-sm font-medium underline underline-offset-4 hover:no-underline"
        >
          Ver todas las ventas
        </Link>
      </div>
      {payments.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="Todavía no hay pagos"
          description="Aquí verás los últimos pagos aprobados."
        />
      ) : (
        <>
          <ul className="flex flex-col gap-3 md:hidden" aria-label="Últimos pagos">
            {payments.map((payment) => (
              <li key={payment.orderId}>
                <Link
                  href={orderPath(payment.orderId)}
                  className="border-border hover:bg-muted/50 flex flex-col gap-1 rounded-lg border p-4 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 font-medium break-words">{productText(payment)}</p>
                    <p className="font-medium whitespace-nowrap tabular-nums">
                      {formatCop(payment.amountCop)}
                    </p>
                  </div>
                  <p className="text-muted-foreground text-sm [overflow-wrap:anywhere]">
                    {payerText(payment)}
                  </p>
                  <p className="text-muted-foreground text-sm">
                    <span className="font-mono">{payment.reference}</span>
                    {` · ${formatDateTime(payment.paidAt)}`}
                  </p>
                </Link>
              </li>
            ))}
          </ul>

          <div className="bg-card hidden rounded-lg border px-2 md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Referencia</TableHead>
                  <TableHead>Producto</TableHead>
                  <TableHead>Alumno</TableHead>
                  <TableHead>Pagado</TableHead>
                  <TableHead className="text-right">Monto</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((payment) => (
                  <TableRow key={payment.orderId}>
                    <TableCell className="py-0">
                      {/* 44 px de alto: en tableta también se toca con el dedo. */}
                      <Link
                        href={orderPath(payment.orderId)}
                        className="flex min-h-11 items-center font-mono underline-offset-4 hover:underline focus-visible:underline"
                      >
                        {payment.reference}
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-56 truncate" title={productText(payment)}>
                      {productText(payment)}
                    </TableCell>
                    <TableCell
                      className="text-muted-foreground max-w-56 truncate"
                      title={payerText(payment)}
                    >
                      {payerText(payment)}
                    </TableCell>
                    <TableCell className="text-muted-foreground whitespace-nowrap">
                      {formatDateTime(payment.paidAt)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatCop(payment.amountCop)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </section>
  );
}

const productText = (payment: RecentPayment) => payment.productName ?? "Producto borrado";
