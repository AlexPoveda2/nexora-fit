import { AppError } from "@/shared/domain/errors";

import { PAYMENT_RESULT_PATH, TERMS_VERSION, normalizeWhatsapp } from "../../domain/checkout-form";
import { canReopenOrder, type CreatedOrder } from "../../domain/order";
import type { CheckoutRepository, PaymentWidget } from "../ports";

export type StartCheckoutInput = {
  productSlug: string;
  name: string;
  email: string;
  /** Tal como se escribió; vacío si no lo dio. */
  whatsapp: string;
  /** Vacío solo al reabrir una orden: sin token no se puede crear otra. */
  captchaToken: string;
};

export type StartCheckoutOptions = {
  /** A dónde ir cuando la transacción termina dentro del Widget. */
  onPaymentFinished: (path: string) => void;
  /** Cancela la apertura del Widget si la persona se fue de la página. */
  signal?: AbortSignal;
  /**
   * La última orden creada en esta página para el mismo producto y correo, cuyo Widget se cerró
   * sin pagar: si sigue pendiente y no ha vencido, se reabre en vez de crear otra.
   */
  previous?: CreatedOrder | null;
  /** Recibe la orden en cuanto existe, aunque después el Widget no abra: se puede reabrir. */
  onOrder?: (order: CreatedOrder) => void;
  now?: number;
};

export type StartedCheckout = { order: CreatedOrder; reopened: boolean };

/**
 * Qué orden se puede reabrir: la del mismo producto y correo (el crédito depende del correo). Un
 * cambio en el nombre o el WhatsApp no crea otra orden: la nueva no tendría el crédito reservado.
 */
export function orderKey(input: Pick<StartCheckoutInput, "productSlug" | "email">): string {
  return JSON.stringify([input.productSlug, input.email.trim().toLowerCase()]);
}

/**
 * ¿La orden anterior sigue sirviendo? La cookie `nxf_checkout` debe apuntar a ella (es la que lee
 * /pago/resultado) y seguir pendiente. Si ya se resolvió (se pagó con un medio lento, se rechazó),
 * `"done"`: se va al resultado en vez de cobrar otra vez. Si no se pudo consultar, se reabre.
 */
async function previousState(
  checkout: CheckoutRepository,
  previous: CreatedOrder,
): Promise<"reopen" | "done" | "gone"> {
  const current = await checkout.getCurrentOrder().catch(() => undefined);
  if (current === undefined) return "reopen";
  if (current === null || current.reference !== previous.reference) return "gone";
  return current.status === "pending" ? "reopen" : "done";
}

/**
 * Crea la orden y abre el Widget con los parámetros que firmó la API (planeación §5.3, pasos 2–4).
 * Si la orden anterior (`previous`) sigue pendiente y no vence, reabre el Widget con ella (con
 * sesión, el crédito queda reservado en esa orden). Resuelve cuando el Widget está abierto; al
 * terminar la transacción avisa que hay que ir a `/pago/resultado`, que es donde se confirma el
 * pago (la API, no el Widget, dice si se aprobó).
 */
export async function startCheckout(
  deps: { checkout: CheckoutRepository; paymentWidget: PaymentWidget },
  input: StartCheckoutInput,
  { onPaymentFinished, signal, previous, onOrder, now = Date.now() }: StartCheckoutOptions,
): Promise<StartedCheckout> {
  let order: CreatedOrder | null = null;
  if (previous && canReopenOrder(previous, now)) {
    const state = await previousState(deps.checkout, previous);
    if (state === "done") {
      onPaymentFinished(PAYMENT_RESULT_PATH);
      return { order: previous, reopened: true };
    }
    if (state === "reopen") order = previous;
  }
  const reopened = order !== null;
  if (!order) {
    // Se contaba con reabrir y ya no se puede: hace falta el captcha para crear otra.
    if (!input.captchaToken) throw new AppError("CAPTCHA_REQUIRED", 400);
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
