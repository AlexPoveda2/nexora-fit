import { PAYMENT_RESULT_PATH, TERMS_VERSION, normalizeWhatsapp } from "../../domain/checkout-form";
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
};

export type StartedCheckout = { reference: string };

/**
 * Crea la orden y abre el Widget con los parámetros que firmó la API (planeación §5.3, pasos 2–4).
 * Resuelve cuando el Widget está abierto; al terminar la transacción avisa que hay que ir a
 * `/pago/resultado`, que es donde se confirma el pago (la API, no el Widget, dice si se aprobó).
 */
export async function startCheckout(
  deps: { checkout: CheckoutRepository; paymentWidget: PaymentWidget },
  input: StartCheckoutInput,
  { onPaymentFinished, signal }: StartCheckoutOptions,
): Promise<StartedCheckout> {
  const order = await deps.checkout.createOrder({
    productSlug: input.productSlug,
    name: input.name.trim(),
    email: input.email.trim(),
    whatsapp: normalizeWhatsapp(input.whatsapp),
    acceptedTermsVersion: TERMS_VERSION,
    captchaToken: input.captchaToken,
  });
  await deps.paymentWidget.open(order.payment, {
    onFinished: () => onPaymentFinished(PAYMENT_RESULT_PATH),
    signal,
  });
  return { reference: order.reference };
}
