import Script from "next/script";

import { WOMPI_WIDGET_SCRIPT_URL } from "@/features/checkout/infrastructure/wompi-payment-widget";

/**
 * Precarga el script del Widget de pago (guía front §9.2): solo lo monta /checkout/[producto], así
 * que ninguna otra página lo descarga. Vive en core porque es el único que conoce el proveedor
 * concreto; la página lo usa sin saber que es Wompi.
 *
 * `afterInteractive` y no `lazyOnload` (el que propone la guía): lazyOnload espera al evento
 * `load` de la página, y con una red lenta la persona puede terminar el formulario antes de que el
 * script siquiera empiece a bajar. Si aun así no está listo, el adaptador lo espera o lo vuelve a
 * pedir.
 */
export function PaymentWidgetScript() {
  return <Script src={WOMPI_WIDGET_SCRIPT_URL} strategy="afterInteractive" />;
}
