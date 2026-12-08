import { ClipboardList, CreditCard, MessageCircle } from "lucide-react";

import { HowItWorks, type Step } from "./how-it-works";

// Cómo funciona el acceso directo (planeación §9.3, pasos 2 a 4), con la misma presentación que
// «Cómo funciona» de la landing. El número de Sam no aparece aquí: solo lo ve quien pagó, en
// «Mis planes». `accessDays` es `null` si la página se generó sin API (solo en el build).
export function DirectAccessSteps({ accessDays }: { accessDays: number | null }) {
  const steps: Step[] = [
    {
      icon: CreditCard,
      title: "Paga en línea",
      description:
        "Con tarjeta, PSE, Nequi o Bancolombia. Recibes tu código de acceso al instante.",
    },
    {
      icon: ClipboardList,
      title: "Cuéntame de ti",
      description:
        "Un cuestionario corto: objetivo, deportes, nivel, días disponibles, lesiones, equipo y edad.",
    },
    {
      icon: MessageCircle,
      title: "Escríbeme por WhatsApp",
      description:
        accessDays === null
          ? "Desde «Mis planes», con tu código de acceso."
          : `Desde «Mis planes», con tu código de acceso. Tienes ${accessDays} días de chat conmigo.`,
    },
  ];
  return <HowItWorks steps={steps} />;
}
