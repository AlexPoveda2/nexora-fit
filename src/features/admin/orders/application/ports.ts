import type { OrderFilters } from "../domain/order-filters";
import type { OrderDetail, OrderSummary } from "../domain/order";

export type OrdersPage = { items: OrderSummary[]; total: number; page: number; pageSize: number };

/** Un producto para el filtro de la lista (`GET /admin/products`). */
export type ProductOption = { id: string; name: string };

/** Órdenes del panel (`/admin/orders`), con la cookie `nxf_admin`. */
export interface OrdersRepository {
  /** Una página, de la más nueva a la más vieja por la fecha de pago (o de creación). */
  list(filters: OrderFilters, pageSize: number): Promise<OrdersPage>;
  /** La orden con sus accesos y los últimos 50 eventos de Wompi. 404 `NOT_FOUND` si no existe. */
  get(id: string): Promise<OrderDetail>;
  /** Los productos de la tienda, para filtrar (los personalizados no salen). */
  products(): Promise<ProductOption[]>;
}
