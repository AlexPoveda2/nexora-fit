import { AppError } from "@/shared/domain/errors";

import type { OpenPaymentOptions, PaymentWidget } from "../application/ports";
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

type WidgetCheckoutConstructor = new (config: WompiWidgetConfig) => WompiCheckout;

declare global {
  interface Window {
    WidgetCheckout?: WidgetCheckoutConstructor;
  }
}

/** Script del Widget. Lo precarga `PaymentWidgetScript` (core) con next/script en el checkout. */
export const WOMPI_WIDGET_SCRIPT_URL = "https://checkout.wompi.co/widget.js";

type WompiPaymentWidgetOptions = {
  /** Cuánto esperar a que `widget.js` cargue antes de rendirse. */
  timeoutMs?: number;
};

function unavailable(message: string): AppError {
  return new AppError("PAYMENT_WIDGET_UNAVAILABLE", 0, message);
}

function toWompiConfig(params: PaymentParams): WompiWidgetConfig {
  const { customerData } = params;
  const hasPhone = Boolean(customerData.phoneNumber && customerData.phoneNumberPrefix);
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
      ...(hasPhone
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

  constructor({ timeoutMs = 10_000 }: WompiPaymentWidgetOptions = {}) {
    this.timeoutMs = timeoutMs;
  }

  async open(params: PaymentParams, { onFinished, signal }: OpenPaymentOptions): Promise<void> {
    const WidgetCheckout = await this.load();
    // La persona se fue de la página mientras cargaba: no se abre el pago encima de otra.
    if (signal?.aborted) return;
    try {
      new WidgetCheckout(toWompiConfig(params)).open((result) =>
        onFinished({ transactionId: result?.transaction?.id ?? null }),
      );
    } catch {
      throw unavailable("El Widget de Wompi rechazó la configuración.");
    }
  }

  /**
   * Normalmente widget.js ya cargó con next/script cuando la persona termina el formulario. Si
   * no, se espera el script que esté en la página, o se agrega uno: next/script no vuelve a pedir
   * un script que falló en la misma sesión, así que el reintento lo hace el adaptador.
   */
  private load(): Promise<WidgetCheckoutConstructor> {
    if (window.WidgetCheckout) return Promise.resolve(window.WidgetCheckout);

    return new Promise((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>(
        `script[src="${WOMPI_WIDGET_SCRIPT_URL}"]`,
      );
      const script = existing ?? document.createElement("script");

      const finish = (error?: AppError) => {
        clearTimeout(timer);
        script.removeEventListener("load", onLoad);
        script.removeEventListener("error", onError);
        if (!error && window.WidgetCheckout) return resolve(window.WidgetCheckout);
        // Se quita el script fallido (o que nunca respondió) para que el próximo intento lo
        // vuelva a pedir.
        script.remove();
        reject(error ?? unavailable("widget.js cargó pero no definió WidgetCheckout."));
      };
      const onLoad = () => finish();
      const onError = () => finish(unavailable("No se pudo cargar widget.js."));
      const timer = setTimeout(
        () => finish(unavailable("widget.js no cargó a tiempo.")),
        this.timeoutMs,
      );

      script.addEventListener("load", onLoad);
      script.addEventListener("error", onError);
      if (!existing) {
        script.src = WOMPI_WIDGET_SCRIPT_URL;
        script.async = true;
        document.head.appendChild(script);
      }
    });
  }
}
