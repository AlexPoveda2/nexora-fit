import type { Metadata } from "next";

import { PaymentWidgetScript } from "@/core/payment-widget-script";
import { CheckoutView } from "@/features/checkout";

// Página interactiva (guía front §5.1): shell del servidor y el checkout en el cliente, porque el
// crédito de la cotización depende de la cookie de sesión. El Widget de pago solo se carga aquí.
export const metadata: Metadata = {
  title: "Completa tu compra · Nexora Fit",
  robots: { index: false, follow: false },
};

type Params = Promise<{ producto: string }>;

export default async function CheckoutPage({ params }: { params: Params }) {
  const { producto } = await params;
  return (
    <>
      <PaymentWidgetScript />
      <CheckoutView productSlug={producto} />
    </>
  );
}
