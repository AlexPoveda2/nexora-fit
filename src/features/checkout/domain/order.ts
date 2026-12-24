// Orden de compra (endpoints §5, planeación §8.5). El estado lo decide la API con el webhook de
// Wompi; el front solo lo consulta para saber cuándo dejar de preguntar.

import type { PurchaseLevel } from "@/shared/domain/purchase-levels";

export const ORDER_STATUSES = [
  "pending",
  "approved",
  "declined",
  "expired",
  "voided",
  "refunded",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export function isOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}

/**
 * `true` cuando la orden ya no va a cambiar sola y `/pago/resultado` deja de consultar (guía
 * front §9.2). Solo `pending` espera al webhook; anular o reembolsar es manual desde el panel.
 */
export function isTerminal(status: OrderStatus): boolean {
  return status !== "pending";
}

/** Datos del formulario de checkout para crear la orden (`POST /orders`). */
export type OrderRequest = {
  productSlug: string;
  /** La duración elegida (politicas.md `DUR-1`); `null` en lo que no tiene duraciones. */
  months: number | null;
  /** El nivel elegido en un plan o el pack (politicas.md `NIV-1`); `null` en lo que no tiene. */
  level: PurchaseLevel | null;
  name: string;
  email: string;
  /** Opcional en el formulario (planeación §5.3). */
  whatsapp: string | null;
  /** Versión de los términos que la persona aceptó (Ley 1581, planeación §13). */
  acceptedTermsVersion: string;
  /** Token de Turnstile: la API no crea la orden sin él. */
  captchaToken: string;
};

/**
 * Parámetros del Widget de Wompi tal como los firma la API (planeación §8.3). El front no
 * calcula ninguno: ni el monto en centavos ni la firma de integridad (guía front §9.2).
 */
export type PaymentParams = {
  publicKey: string;
  currency: string;
  amountInCents: number;
  reference: string;
  signatureIntegrity: string;
  redirectUrl: string;
  /** ISO 8601 en UTC; entra en la firma, así que se pasa sin tocar. */
  expirationTime: string;
  customerData: {
    email: string;
    fullName: string;
    /** Vacío si la persona no dio WhatsApp. */
    phoneNumber: string;
    phoneNumberPrefix: string;
  };
};

/** Una orden que se puede pagar (o volver a pagar) con el Widget. */
export type PayableOrder = {
  reference: string;
  payment: PaymentParams;
};

/**
 * Orden recién creada. Siempre nace `pending` con los parámetros del Widget (ajuste A7), así que
 * no lleva estado: el que importa se consulta después con `getCurrentOrder`.
 */
export type CreatedOrder = PayableOrder & {
  priceCop: number;
  /** Descuento por subir de nivel (politicas.md `NIV-4`); 0 si no aplica. */
  levelDiscountCop: number;
  creditCop: number;
  totalCop: number;
};

/** Margen para no reabrir el Widget con una orden a punto de vencer. */
export const REOPEN_MARGIN_MS = 60_000;

/**
 * La orden ya creada sirve para volver a abrir el Widget (endpoints §5): si la persona lo cerró sin
 * pagar, se reabre con los mismos parámetros mientras no venzan. Crear otra orden dejaría el
 * crédito reservado en la primera y la segunda se cobraría completa.
 */
export function canReopenOrder(order: PayableOrder, now: number): boolean {
  const expires = Date.parse(order.payment.expirationTime);
  return Number.isFinite(expires) && expires - REOPEN_MARGIN_MS > now;
}

/**
 * Lo que la compra le da a este navegador cuando la orden se aprueba (ajuste A2): el código y la
 * sesión solo si la orden creó la llave; si el correo ya tenía llave, `code` es `null`.
 */
export type CheckoutResult = {
  newKey: boolean;
  code: string | null;
  canStartSession: boolean;
};

/** Orden ligada a la cookie `nxf_checkout` de este navegador (`GET /checkout/order`). */
export type CurrentOrder = {
  reference: string;
  status: OrderStatus;
  product: { slug: string; name: string };
  /** El nivel comprado de un plan o el pack; `null` en lo que no tiene niveles (o de antes). */
  level: PurchaseLevel | null;
  /**
   * Los días de acceso que cobra la orden (la duración elegida), o `null` si el producto ya no
   * existe (#264 del back).
   */
  accessDays: number | null;
  /** `null` mientras la orden no esté aprobada. */
  result: CheckoutResult | null;
  /**
   * Los mismos parámetros del Widget con que se creó, solo mientras la orden siga `pending` y el
   * Widget no haya vencido (#239 del back); `null` en cualquier otro caso.
   */
  payment: PaymentParams | null;
};

/**
 * La orden pendiente de este navegador que se puede reabrir desde el checkout de `productSlug`
 * con `email` (p. ej. tras recargar la página), o `null`. Tiene que ser del mismo producto y nivel
 * (una orden del Básico no paga el Intermedio), de la misma duración (`accessDays`: una orden de 1 mes no paga los 12 que se eligieron) y del mismo
 * correo (el crédito de la mejora al pack depende del correo), no estar por vencer y no
 * cobrar más que el total que muestra la página (`shownTotalCop`): puede ser menos, porque la
 * orden pendiente tiene reservado el crédito y la cotización ya no lo descuenta. Solo se usa al
 * pulsar «Pagar»: una orden puede seguir `pending` mientras PSE o Nequi terminan, y reabrirla
 * sola podría acabar en un cobro doble.
 */
export function reopenableOrder(
  current: CurrentOrder | null,
  wanted: {
    productSlug: string;
    level: PurchaseLevel | null;
    accessDays: number;
    email: string;
    shownTotalCop: number;
  },
  now: number,
): PayableOrder | null {
  if (current?.status !== "pending" || current.payment === null) return null;
  if (current.product.slug !== wanted.productSlug) return null;
  if (current.level !== wanted.level) return null;
  if (current.accessDays !== wanted.accessDays) return null;
  const { customerData, amountInCents } = current.payment;
  if (customerData.email.trim().toLowerCase() !== wanted.email.trim().toLowerCase()) return null;
  // En centavos, como los firma la API: no se convierte el monto del Widget.
  if (amountInCents > wanted.shownTotalCop * 100) return null;
  const order = { reference: current.reference, payment: current.payment };
  return canReopenOrder(order, now) ? order : null;
}
