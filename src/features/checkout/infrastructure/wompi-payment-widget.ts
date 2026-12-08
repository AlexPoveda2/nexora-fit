import { AppError } from "@/shared/domain/errors";

import type { PaymentOutcome, PaymentWidget } from "../application/ports";
import type { PaymentParams } from "../domain/order";

// API del Widget de Wompi (docs.wompi.co/docs/colombia/widget-checkout-web). Solo lo que se usa.
type WompiWidgetConfig = {
  currency: string;
  amountInCents: number;
  reference: string;
  publicKey: string;
  signature: { integrity: string };
  redirectUrl: string;
  expirationTime: string;
  customerData: {
    email: string;
    fullName: string;
    phoneNumber?: string;
    phoneNumberPrefix?: string;
  };
};

type WompiCheckout = {
  open(callback: (result: { transaction?: { id?: string } }) => void): void;
};

declare global {
  interface Window {
    WidgetCheckout?: new (config: WompiWidgetConfig) => WompiCheckout;
  }
}

/** Script del Widget. Lo carga `PaymentWidgetScript` (core) con next/script solo en el checkout. */
export const WOMPI_WIDGET_SCRIPT_URL = "https://checkout.wompi.co/widget.js";

type WompiPaymentWidgetOptions = {
  /** Cuánto esperar a que `widget.js` termine de cargar antes de rendirse. */
  timeoutMs?: number;
  intervalMs?: number;
};

function toWompiConfig(params: PaymentParams): WompiWidgetConfig {
  const { customerData } = params;
  return {
    currency: params.currency,
    amountInCents: params.amountInCents,
    reference: params.reference,
    publicKey: params.publicKey,
    signature: { integrity: params.signatureIntegrity },
    redirectUrl: params.redirectUrl,
    expirationTime: params.expirationTime,
    customerData: {
      email: customerData.email,
      fullName: customerData.fullName,
      // Wompi pide el número y su prefijo juntos: sin WhatsApp no se envía ninguno de los dos y
      // la persona lo escribe en el Widget si el medio de pago lo necesita.
      ...(customerData.phoneNumber
        ? {
            phoneNumber: customerData.phoneNumber,
            phoneNumberPrefix: customerData.phoneNumberPrefix,
          }
        : {}),
    },
  };
}

/**
 * Adaptador del Widget de Wompi (planeación §8.3, guía front §9.2). Pasa los parámetros tal como
 * los firmó la API: no calcula montos ni firmas. Es el único lugar que toca `window.WidgetCheckout`.
 */
export class WompiPaymentWidget implements PaymentWidget {
  private readonly timeoutMs: number;
  private readonly intervalMs: number;

  constructor({ timeoutMs = 10_000, intervalMs = 100 }: WompiPaymentWidgetOptions = {}) {
    this.timeoutMs = timeoutMs;
    this.intervalMs = intervalMs;
  }

  async open(params: PaymentParams, onFinished: (outcome: PaymentOutcome) => void): Promise<void> {
    const WidgetCheckout = await this.waitForWidget();
    const checkout = new WidgetCheckout(toWompiConfig(params));
    checkout.open((result) => onFinished({ transactionId: result?.transaction?.id ?? null }));
  }

  // next/script carga widget.js con lazyOnload: casi siempre está listo cuando la persona termina
  // el formulario, pero con una red lenta se espera un poco antes de dar el error.
  private waitForWidget(): Promise<NonNullable<Window["WidgetCheckout"]>> {
    return new Promise((resolve, reject) => {
      const startedAt = Date.now();
      const check = () => {
        if (window.WidgetCheckout) return resolve(window.WidgetCheckout);
        if (Date.now() - startedAt >= this.timeoutMs) {
          return reject(
            new AppError("PAYMENT_WIDGET_UNAVAILABLE", 0, "El Widget de Wompi no cargó."),
          );
        }
        setTimeout(check, this.intervalMs);
      };
      check();
    });
  }
}
