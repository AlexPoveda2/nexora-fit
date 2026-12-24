import type { Metadata } from "next";

import { PaymentWidgetScript } from "@/core/payment-widget-script";
import { CheckoutView } from "@/features/checkout";
import { parseMonthsParam } from "@/shared/domain/durations";
import { parseLevelParam } from "@/shared/domain/purchase-levels";

// Página interactiva (guía front §5.1): shell del servidor y el checkout en el cliente, porque el
// crédito de la cotización depende de la cookie de sesión. El Widget de pago solo se carga aquí.
export const metadata: Metadata = {
  title: "Completa tu compra · Nexora Fit",
  robots: { index: false, follow: false },
};

type Params = Promise<{ producto: string }>;
type SearchParams = Promise<{ meses?: string | string[]; nivel?: string | string[] }>;

export default async function CheckoutPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { producto } = await params;
  // `?meses=N` preselecciona la duración y `?nivel=basico|intermedio` el nivel (correos de
  // renovación, «Mis planes», el catálogo).
  const { meses, nivel } = await searchParams;
  return (
    <>
      <PaymentWidgetScript />
      <CheckoutView
        productSlug={producto}
        initialMonths={parseMonthsParam(meses)}
        initialLevel={parseLevelParam(nivel)}
      />
    </>
  );
}
