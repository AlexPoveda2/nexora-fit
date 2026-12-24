import { AppError } from "@/shared/domain/errors";
import type { PurchaseLevel } from "@/shared/domain/purchase-levels";

import { PAYMENT_RESULT_PATH, TERMS_VERSION, normalizeWhatsapp } from "../../domain/checkout-form";
import {
  canReopenOrder,
  reopenableOrder,
  type CurrentOrder,
  type PayableOrder,
} from "../../domain/order";
import type { CheckoutRepository, PaymentWidget } from "../ports";

export type StartCheckoutInput = {
  productSlug: string;
  /** La duración que muestra la página (la cotizada); `null` si el producto no tiene duraciones. */
  months: number | null;
  /** El nivel que muestra la página (el cotizado); `null` si el producto no tiene niveles. */
  level: PurchaseLevel | null;
  /** Los días de esa duración: una orden pendiente de otra duración no se reabre. */
  accessDays: number;
  name: string;
  email: string;
  /** Tal como se escribió; vacío si no lo dio. */
  whatsapp: string;
  /** El total que muestra la página: una orden pendiente que cobre más no se reabre. */
  shownTotalCop: number;
  /**
   * Vacío si no hay token: solo sirve para reabrir una orden (la de esta página o la pendiente de
   * este navegador). Si no hay cuál, falla con `CAPTCHA_REQUIRED` sin crear nada.
   */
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
  previous?: PayableOrder | null;
  /** Recibe la orden en cuanto existe, aunque después el Widget no abra: se puede reabrir. */
  onOrder?: (order: PayableOrder) => void;
  now?: number;
};

export type StartedCheckout = { order: PayableOrder; reopened: boolean };

/**
 * Qué orden se puede reabrir: la del mismo producto, nivel, duración y correo (el crédito depende
 * del correo). Un cambio en el nombre o el WhatsApp no crea otra orden: la nueva no tendría el
 * crédito reservado. Otra duración u otro nivel sí: se paga otra cosa.
 */
export function orderKey(
  input: Pick<StartCheckoutInput, "productSlug" | "level" | "months" | "email">,
): string {
  return JSON.stringify([
    input.productSlug,
    input.level,
    input.months,
    input.email.trim().toLowerCase(),
  ]);
}

/**
 * ¿La orden anterior sigue sirviendo? La cookie `nxf_checkout` debe apuntar a ella (es la que lee
 * /pago/resultado) y seguir pendiente. Si ya se resolvió (se pagó con un medio lento, se rechazó),
 * `"done"`: se va al resultado en vez de cobrar otra vez. Si no se pudo consultar, se reabre.
 */
async function previousState(
  currentOrder: () => Promise<CurrentOrder | null>,
  previous: PayableOrder,
): Promise<"reopen" | "done" | "gone"> {
  const current = await currentOrder().catch(() => undefined);
  if (current === undefined) return "reopen";
  if (current === null || current.reference !== previous.reference) return "gone";
  return current.status === "pending" ? "reopen" : "done";
}

/**
 * Crea la orden y abre el Widget con los parámetros que firmó la API (planeación §5.3, pasos 2–4).
 * Antes de crear otra, reabre la que ya hay, con el mismo producto, duración y correo, mientras siga
 * pendiente y no venza (con sesión, el crédito queda reservado en esa orden):
 * - la anterior de esta página (`previous`), cuyo Widget se cerró sin pagar;
 * - si no, la pendiente de este navegador (`GET /checkout/order`), p. ej. tras recargar, si no
 *   cobra más que el total que se muestra.
 * Solo se llama al pulsar «Pagar»: nunca se reabre un pago sola. Resuelve cuando el Widget está
 * abierto; al terminar la transacción avisa que hay que ir a `/pago/resultado`, que es donde se
 * confirma el pago (la API, no el Widget, dice si se aprobó).
 */
export async function startCheckout(
  deps: { checkout: CheckoutRepository; paymentWidget: PaymentWidget },
  input: StartCheckoutInput,
  { onPaymentFinished, signal, previous, onOrder, now = Date.now() }: StartCheckoutOptions,
): Promise<StartedCheckout> {
  // `GET /checkout/order` una sola vez por toque, aunque se use dos veces.
  let current: Promise<CurrentOrder | null> | null = null;
  const currentOrder = () => (current ??= deps.checkout.getCurrentOrder());
  let order: PayableOrder | null = null;
  if (previous && canReopenOrder(previous, now)) {
    const state = await previousState(currentOrder, previous);
    if (state === "done") {
      onPaymentFinished(PAYMENT_RESULT_PATH);
      return { order: previous, reopened: true };
    }
    if (state === "reopen") order = previous;
  }
  // La pendiente de este navegador (cookie `nxf_checkout`), p. ej. tras recargar (#168). Si no se
  // pudo consultar, falla (se puede reintentar): crear otra dejaría el crédito reservado en ella.
  order ??= reopenableOrder(await currentOrder(), input, now);
  const reopened = order !== null;
  if (!order) {
    // Se contaba con reabrir y ya no se puede: hace falta el captcha para crear otra.
    if (!input.captchaToken) throw new AppError("CAPTCHA_REQUIRED", 400);
    order = await deps.checkout.createOrder({
      productSlug: input.productSlug,
      months: input.months,
      level: input.level,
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
