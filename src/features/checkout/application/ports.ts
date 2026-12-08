import type { CreatedOrder, CurrentOrder, OrderRequest } from "../domain/order";
import type { Quote } from "../domain/quote";

export interface CheckoutRepository {
  /** Precio, crédito y total de un producto. Falla con `PRODUCT_UNAVAILABLE` si no se vende. */
  quote(productSlug: string): Promise<Quote>;
  /** Crea la orden `pending` y deja la cookie `nxf_checkout` en este navegador. */
  createOrder(order: OrderRequest): Promise<CreatedOrder>;
  /** La orden de la cookie `nxf_checkout`, o `null` si este navegador no tiene una vigente. */
  getCurrentOrder(): Promise<CurrentOrder | null>;
  /** Abre la sesión del alumno con la orden aprobada que creó su llave (`canStartSession`). */
  startSession(): Promise<void>;
}
