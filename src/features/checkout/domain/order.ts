// Orden de compra (endpoints §5, planeación §8.5). El estado lo decide la API con el webhook de
// Wompi; el front solo lo consulta para saber cuándo dejar de preguntar.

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

/**
 * Orden recién creada. Siempre nace `pending` con los parámetros del Widget (ajuste A7), así que
 * no lleva estado: el que importa se consulta después con `getCurrentOrder`.
 */
export type CreatedOrder = {
  reference: string;
  priceCop: number;
  creditCop: number;
  totalCop: number;
  payment: PaymentParams;
};

/** Margen para no reabrir el Widget con una orden a punto de vencer. */
export const REOPEN_MARGIN_MS = 60_000;

/**
 * La orden ya creada sirve para volver a abrir el Widget (endpoints §5): si la persona lo cerró sin
 * pagar, se reabre con los mismos parámetros mientras no venzan. Crear otra orden dejaría el
 * crédito reservado en la primera y la segunda se cobraría completa.
 */
export function canReopenOrder(order: CreatedOrder, now: number): boolean {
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
  /** `null` mientras la orden no esté aprobada. */
  result: CheckoutResult | null;
};
