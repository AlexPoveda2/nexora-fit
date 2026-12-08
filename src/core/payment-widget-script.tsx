import Script from "next/script";

import { WOMPI_WIDGET_SCRIPT_URL } from "@/features/checkout/infrastructure/wompi-payment-widget";

/**
 * Carga el script del Widget de pago (guía front §9.2): solo lo monta /checkout/[producto], así que
 * ninguna otra página lo descarga. Vive en core porque es el único que conoce el proveedor
 * concreto; la página lo usa sin saber que es Wompi.
 */
export function PaymentWidgetScript() {
  return <Script src={WOMPI_WIDGET_SCRIPT_URL} strategy="lazyOnload" />;
}
