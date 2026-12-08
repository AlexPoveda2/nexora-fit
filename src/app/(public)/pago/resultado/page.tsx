import type { Metadata } from "next";

import { PaymentResult } from "@/features/checkout";

// Página interactiva (guía front §5.1): el resultado depende de la cookie nxf_checkout de este
// navegador, así que se consulta en el cliente. Sin indexar: no tiene nada para buscadores.
export const metadata: Metadata = {
  title: "Resultado del pago · Nexora Fit",
  robots: { index: false, follow: false },
};

export default function PaymentResultPage() {
  return <PaymentResult />;
}
