import type { OrderFilters } from "../domain/order-filters";
import type { OrderDetail, OrderSummary } from "../domain/order";
import type { ReconcileResult, VoidKind, VoidResult } from "../domain/order-actions";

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
  /** Anula o reembolsa una orden aprobada. 409 `INVALID_ORDER_STATE` si ya no lo está. */
  void(id: string, input: { status: VoidKind; reason: string }): Promise<VoidResult>;
  /**
   * Consulta a Wompi la transacción en el momento y la aplica. 409 `INVALID_ORDER_STATE`
   * (`details.reason`: `status` o `payment_link`); 503 `PAYMENT_PROVIDER_UNAVAILABLE`.
   */
  reconcile(id: string): Promise<ReconcileResult>;
}
