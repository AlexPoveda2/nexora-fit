import { purchaseLevelLabel, type PurchaseLevel } from "@/shared/domain/purchase-levels";

// Órdenes del panel (planeación §10, contrato §10.5): para resolver reclamos y reembolsos. El estado
// es el que ve el panel (un link de pago vencido sale `expired`) y los montos los da la API.

export type OrderStatus = "pending" | "approved" | "declined" | "expired" | "voided" | "refunded";

export const ORDER_STATUSES: readonly OrderStatus[] = [
  "pending",
  "approved",
  "declined",
  "expired",
  "voided",
  "refunded",
];

export const isOrderStatus = (value: string | null): value is OrderStatus =>
  (ORDER_STATUSES as readonly (string | null)[]).includes(value);

/** Nombres fijos del estado: la UI nunca muestra el valor crudo de la API. */
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Pendiente",
  approved: "Aprobada",
  declined: "Rechazada",
  expired: "Vencida",
  voided: "Anulada",
  refunded: "Reembolsada",
};

export const ORDER_STATUS_TONE: Record<OrderStatus, "neutral" | "success" | "warning" | "danger"> =
  {
    pending: "warning",
    approved: "success",
    declined: "danger",
    expired: "neutral",
    voided: "neutral",
    refunded: "neutral",
  };

export type OrderProduct = { id: string; slug: string; name: string; type: string };

export type OrderSummary = {
  id: string;
  reference: string;
  /** `null` si la API manda un estado que el front no conoce (se muestra «Estado desconocido»). */
  status: OrderStatus | null;
  /** `null` si el producto ya no existe. */
  product: OrderProduct | null;
  /** `null` en órdenes viejas. */
  name: string | null;
  email: string;
  whatsapp: string | null;
  /** Lo que se cobró (después de los descuentos). El precio es `amountCop + levelDiscountCop + creditCop`. */
  amountCop: number;
  creditCop: number;
  /**
   * El nivel comprado (politicas.md `NIV-1`); `null` en el acceso directo, un personalizado o lo
   * vendido antes de los niveles.
   */
  level: PurchaseLevel | null;
  /** Descuento por subir de nivel (`NIV-4`); 0 si no tuvo. */
  levelDiscountCop: number;
  /** Wompi cobró otro monto: lo revisa soporte. */
  amountMismatch: boolean;
  /** Orden de un link de pago (plan personalizado), no del Widget. */
  paymentLink: boolean;
  createdAt: string;
  approvedAt: string | null;
};

export type OrderEntitlement = {
  id: string;
  /** `plan` o `direct_access`. */
  type: string;
  /** `null` en el acceso directo. */
  planName: string | null;
  startsAt: string;
  endsAt: string;
  revoked: boolean;
};

/** Un evento guardado de Wompi: del webhook (`source: null`) o de una consulta a su API. */
export type WompiEvent = {
  id: string;
  receivedAt: string;
  /** Solo dice que la firma es válida: no que sea de esta orden ni que se haya aplicado. */
  checksumOk: boolean;
  /** Se aplicó a la orden después de confirmarlo con Wompi. */
  processed: boolean;
  event: string | null;
  source: string | null;
  transactionId: string | null;
  status: string | null;
  amountCop: number | null;
  paymentMethodType: string | null;
  payload: Record<string, unknown>;
};

export type OrderDetail = OrderSummary & {
  acceptedTermsVersion: string;
  accessDays: number | null;
  createdKey: boolean | null;
  accessEmailSentAt: string | null;
  paymentLinkUrl: string | null;
  paymentLinkExpiresAt: string | null;
  voidReason: string | null;
  voidedAt: string | null;
  /** La llave del correo de la orden (`null` si no hay). */
  key: { id: string; publicId: string; name: string } | null;
  /** Los accesos que dio esta orden, anulados incluidos. */
  entitlements: OrderEntitlement[];
  /** Los últimos 50, del más viejo al más nuevo. */
  wompiEvents: WompiEvent[];
  wompiEventsTotal: number;
};

/** La fecha de la orden en el panel: la de pago o, si no se pagó, la de creación (contrato §10.5). */
export const orderDate = (order: OrderSummary) => order.approvedAt ?? order.createdAt;

/** Quién compró: el nombre si lo hay; si no (órdenes viejas), el correo. */
export const buyerText = (order: OrderSummary) => order.name ?? order.email;

/** El precio antes de los descuentos: lo cobrado, el descuento por subir de nivel y el crédito. */
export const orderPrice = (
  order: Pick<OrderSummary, "amountCop" | "levelDiscountCop" | "creditCop">,
) => order.amountCop + order.levelDiscountCop + order.creditCop;

/** «Plan Boxeo · Intermedio», o solo el producto si la orden no tiene nivel. */
export function productText(order: Pick<OrderSummary, "product" | "level">): string {
  const product = order.product?.name ?? "Producto borrado";
  return order.level ? `${product} · ${purchaseLevelLabel(order.level)}` : product;
}

/** «Plan Boxeo» o «Acceso directo». */
export const entitlementText = (entitlement: OrderEntitlement) =>
  entitlement.planName ?? (entitlement.type === "direct_access" ? "Acceso directo" : "Acceso");

const SOURCE_LABEL: Record<string, string> = {
  reconcile_job: "Consulta automática a Wompi",
  checkout_status_poll: "Consulta desde la página de pago",
  admin_reconcile: "Consulta desde el panel",
};

/** De dónde salió el evento: el webhook (con su nombre) o una consulta a la API de Wompi. */
export function wompiEventOrigin(event: WompiEvent): string {
  if (event.source) return SOURCE_LABEL[event.source] ?? `Consulta (${event.source})`;
  return event.event ? `Webhook · ${event.event}` : "Webhook";
}

const WOMPI_STATUS_LABEL: Record<string, string> = {
  APPROVED: "Aprobada",
  DECLINED: "Rechazada",
  VOIDED: "Anulada",
  ERROR: "Error",
  PENDING: "Pendiente",
};

/** Estado de la transacción en Wompi, en palabras; uno que no se conoce, tal cual. */
export const wompiStatusText = (status: string) => WOMPI_STATUS_LABEL[status] ?? status;

const PAYMENT_METHOD_LABEL: Record<string, string> = {
  CARD: "Tarjeta",
  PSE: "PSE",
  NEQUI: "Nequi",
  BANCOLOMBIA_TRANSFER: "Botón Bancolombia",
  BANCOLOMBIA_QR: "QR Bancolombia",
  DAVIPLATA: "Daviplata",
};

export const paymentMethodText = (method: string) => PAYMENT_METHOD_LABEL[method] ?? method;
