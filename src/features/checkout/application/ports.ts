import type { PurchaseLevel } from "@/shared/domain/purchase-levels";

import type { CreatedOrder, CurrentOrder, OrderRequest, PaymentParams } from "../domain/order";
import type { Quote, SessionStudent } from "../domain/quote";

export interface CheckoutRepository {
  /**
   * Precio, crédito y total de un producto en `months` (la duración por defecto si es `null`) y
   * `level` (Básico si es `null`, en un plan o el pack). Falla con `PRODUCT_UNAVAILABLE` si no se
   * vende, con `DURATION_UNAVAILABLE` si esa duración no está a la venta y con
   * `LEVEL_UNAVAILABLE` si se pide un nivel en un producto sin niveles.
   */
  quote(productSlug: string, months?: number | null, level?: PurchaseLevel | null): Promise<Quote>;
  /**
   * El alumno de la sesión (`GET /me`), o `null` sin sesión (o vencida): el checkout es público y
   * un 401 aquí no es un error. La cotización y la orden aplican el crédito solo con ese correo.
   */
  sessionStudent(): Promise<SessionStudent | null>;
  /**
   * Cierra la sesión del alumno en este navegador (`POST /me/logout`) para comprar con otro
   * correo. Termina bien aunque la sesión ya no sirva: la API la revoca igual y borra la cookie.
   */
  endSession(): Promise<void>;
  /** Crea la orden `pending` y deja la cookie `nxf_checkout` en este navegador. */
  createOrder(order: OrderRequest): Promise<CreatedOrder>;
  /** La orden de la cookie `nxf_checkout`, o `null` si este navegador no tiene una vigente. */
  getCurrentOrder(): Promise<CurrentOrder | null>;
  /**
   * Abre la sesión del alumno con la orden aprobada que creó su llave (`canStartSession`). Falla
   * con `CHECKOUT_SESSION_NOT_ALLOWED` si la orden no lo permite o este navegador ya no la tiene.
   */
  startSession(): Promise<void>;
}

/** Lo que devuelve el Widget al terminar una transacción. No confirma el pago: eso lo dice la API. */
export type PaymentOutcome = {
  /** ID de la transacción en Wompi, si el Widget lo entregó. */
  transactionId: string | null;
};

export type OpenPaymentOptions = {
  /** Se llama si la transacción termina dentro del Widget (aprobada o no). */
  onFinished: (outcome: PaymentOutcome) => void;
  /** Cancela la apertura si la persona se fue de la página mientras el Widget cargaba. */
  signal?: AbortSignal;
};

export interface PaymentWidget {
  /**
   * Abre el Widget de pago sobre la página con los parámetros que firmó la API y resuelve cuando
   * está abierto. Si la persona lo cierra sin pagar, `onFinished` no se llama. Falla con
   * `PAYMENT_WIDGET_UNAVAILABLE` si el Widget no cargó o no se pudo abrir.
   */
  open(params: PaymentParams, options: OpenPaymentOptions): Promise<void>;
}
