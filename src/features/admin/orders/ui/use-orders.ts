import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";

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
