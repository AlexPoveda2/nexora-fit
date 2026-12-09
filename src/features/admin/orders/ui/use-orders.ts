import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";
import { AppError } from "@/shared/domain/errors";

import { voidOrder } from "../application/use-cases/void-order";
import type { OrderDetail } from "../domain/order";
import type { VoidKind } from "../domain/order-actions";
import { ORDERS_PAGE_SIZE, type OrderFilters } from "../domain/order-filters";

export const ORDERS_KEY = ["admin", "orders"] as const;
export const orderKey = (id: string) => [...ORDERS_KEY, "order", id] as const;

/**
 * Una página de órdenes (`['admin', 'orders', 'list', filtros]`, 30 s). Mientras llega otra
 * búsqueda o página se sigue viendo la anterior (planeación front §6).
 */
export function useOrders(filters: OrderFilters) {
  const { orders } = useContainer();
  return useQuery({
    queryKey: [...ORDERS_KEY, "list", filters],
    queryFn: () => orders.list(filters, ORDERS_PAGE_SIZE),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}

/** El detalle de una orden con sus accesos y eventos de Wompi. */
export function useOrder(id: string) {
  const { orders } = useContainer();
  return useQuery({ queryKey: orderKey(id), queryFn: () => orders.get(id), staleTime: 30_000 });
}

/** Los productos para el filtro: cambian poco (5 min). */
export function useOrderProducts() {
  const { orders } = useContainer();
  return useQuery({
    queryKey: [...ORDERS_KEY, "products"],
    queryFn: () => orders.products(),
    staleTime: 5 * 60_000,
  });
}

/** Todo el panel menos la sesión (`me`) y, si se indica, el detalle que ya se actualizó. */
const panelExcept = (orderId?: string) => ({
  queryKey: ["admin"],
  predicate: (query: { queryKey: readonly unknown[] }) =>
    query.queryKey[1] !== "me" && (orderId === undefined || query.queryKey[3] !== orderId),
});

/** La orden cambió en otra parte (409): se vuelve a pedir todo, también el detalle. */
export const isOrderConflict = (error: unknown): error is AppError =>
  error instanceof AppError && error.code === "INVALID_ORDER_STATE";

/**
 * Anular y conciliar comparten el ciclo: antes de enviar se cancela una lectura del detalle en
 * curso (si no, su respuesta vieja pisaría la nueva); al terminar, el detalle toma la respuesta y
 * se marca viejo todo el panel (`['admin', …]`): la lista, las ventas del inicio (una anulada deja
 * de contar), el alumno y el acceso directo. Ante un 409 se marca viejo todo, también el detalle.
 * Solo se vuelven a pedir las consultas en pantalla. Nunca reintenta sola.
 */
function useOrderMutation<TInput, TResult extends { order: OrderDetail }>(
  id: string,
  mutationFn: (input: TInput) => Promise<TResult>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onMutate: () => queryClient.cancelQueries({ queryKey: orderKey(id) }),
    onSuccess: (result) => {
      queryClient.setQueryData(orderKey(result.order.id), result.order);
      void queryClient.invalidateQueries(panelExcept(result.order.id));
    },
    onError: (error) => {
      if (isOrderConflict(error)) void queryClient.invalidateQueries(panelExcept());
    },
  });
}

/** Anular o reembolsar (TF-60). */
export function useVoidOrder(id: string) {
  const { orders } = useContainer();
  return useOrderMutation(id, (input: { status: VoidKind; reason: string }) =>
    voidOrder(orders, { orderId: id, ...input }),
  );
}

/** «Consultar Wompi» (TF-60): la API consulta la transacción y la aplica como el webhook. */
export function useReconcileOrder(id: string) {
  const { orders } = useContainer();
  return useOrderMutation(id, () => orders.reconcile(id));
}
