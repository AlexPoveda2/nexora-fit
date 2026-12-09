import { filtersToParams, type OrderFilters } from "../domain/order-filters";

/** Rutas de las órdenes del panel (planeación front §2.3). */
export const ORDERS_PATH = "/admin/ordenes";
export const orderPath = (id: string) => `${ORDERS_PATH}/${id}`;
/** El detalle del alumno (HUF-26). */
export const keyPath = (id: string) => `/admin/alumnos/${id}`;

/** La lista ya filtrada, p. ej. las ventas aprobadas de hoy desde el inicio del panel. */
export function ordersPathWith(filters: Partial<Omit<OrderFilters, "page">>): string {
  const query = filtersToParams(filters).toString();
  return query ? `${ORDERS_PATH}?${query}` : ORDERS_PATH;
}
