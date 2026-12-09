import { PAYMENT_RESULT_PATH, TERMS_VERSION, normalizeWhatsapp } from "../../domain/checkout-form";
import { canReopenOrder, type CreatedOrder } from "../../domain/order";
import type { CheckoutRepository, PaymentWidget } from "../ports";

export type StartCheckoutInput = {
  productSlug: string;
  name: string;
  email: string;
  /** Tal como se escribió; vacío si no lo dio. */
  whatsapp: string;
  captchaToken: string;
};

export type StartCheckoutOptions = {
  /** A dónde ir cuando la transacción termina dentro del Widget. */
  onPaymentFinished: (path: string) => void;
  /** Cancela la apertura del Widget si la persona se fue de la página. */
  signal?: AbortSignal;
  /**
   * La orden que ya se creó con estos mismos datos y cuyo Widget se cerró sin pagar: si no ha
   * vencido, se reabre en vez de crear otra.
   */
  previous?: CreatedOrder | null;
  /** Recibe la orden en cuanto existe, aunque después el Widget no abra: se puede reabrir. */
  onOrder?: (order: CreatedOrder) => void;
  now?: number;
};

export type StartedCheckout = { order: CreatedOrder; reopened: boolean };

/** La forma en que se crea la orden con estos datos: dos envíos iguales dan la misma clave. */
export function orderKey(input: StartCheckoutInput): string {
  return JSON.stringify([
    input.productSlug,
    input.name.trim(),
    input.email.trim().toLowerCase(),
    normalizeWhatsapp(input.whatsapp),
  ]);
}

/**
 * Crea la orden y abre el Widget con los parámetros que firmó la API (planeación §5.3, pasos 2–4).
 * Si ya hay una orden vigente con los mismos datos (`previous`), reabre el Widget con ella.
 * Resuelve cuando el Widget está abierto; al terminar la transacción avisa que hay que ir a
 * `/pago/resultado`, que es donde se confirma el pago (la API, no el Widget, dice si se aprobó).
 */
export async function startCheckout(
  deps: { checkout: CheckoutRepository; paymentWidget: PaymentWidget },
  input: StartCheckoutInput,
  { onPaymentFinished, signal, previous, onOrder, now = Date.now() }: StartCheckoutOptions,
): Promise<StartedCheckout> {
  let order: CreatedOrder;
  let reopened = false;
  if (previous && canReopenOrder(previous, now)) {
    order = previous;
    reopened = true;
  } else {
    order = await deps.checkout.createOrder({
      productSlug: input.productSlug,
      name: input.name.trim(),
      email: input.email.trim(),
      whatsapp: normalizeWhatsapp(input.whatsapp),
      acceptedTermsVersion: TERMS_VERSION,
      captchaToken: input.captchaToken,
    });
  }
  onOrder?.(order);
  await deps.paymentWidget.open(order.payment, {
    onFinished: () => onPaymentFinished(PAYMENT_RESULT_PATH),
    signal,
  });
  return { order, reopened };
}
