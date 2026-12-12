import { CreditCard, Dumbbell, KeyRound, type LucideIcon } from "lucide-react";

import { cn } from "@/shared/lib/utils";
import { Container } from "@/shared/ui/container";

import { Eyebrow } from "./eyebrow";

export type Step = { icon: LucideIcon; title: string; description: string };

const STEPS: Step[] = [
  {
    icon: CreditCard,
    title: "Elige tu deporte y paga en línea",
    description: "Con tarjeta, PSE, Nequi o Bancolombia.",
  },
  {
    icon: KeyRound,
    title: "Recibe tu código de acceso",
    description: "Al instante, en pantalla y en tu correo.",
  },
  {
    icon: Dumbbell,
    title: "Entra y entrena",
    description: "Rutinas día a día y videos de técnica, desde el celular o el PC.",
  },
];

// Cómo funciona (planeación §3.4, COMPONENTES.md del design system): 3 pasos con un ícono en un
// cuadro negro, el número grande (solo visual: el <ol> ya anuncia el orden), título y una línea.
// Desde md, en 3 columnas separadas por una línea. `tone` elige el fondo para alternar con la
// sección vecina (VISUAL.md, «Ritmo de la landing»): en la landing va en `background` porque el
// catálogo que sigue es `muted`. /acceso-directo la usa con sus propios pasos (DirectAccessSteps).
export function HowItWorks({
  title = "Cómo funciona",
  eyebrow,
  steps = STEPS,
  tone = "muted",
}: {
  title?: string;
  eyebrow?: string;
  steps?: Step[];
  tone?: "muted" | "background";
}) {
  return (
    <section
      aria-labelledby="como-funciona-titulo"
      id="como-funciona"
      className={cn("py-16 md:py-24", tone === "muted" && "bg-muted")}
    >
      <Container>
        {eyebrow && <Eyebrow className="mb-3">{eyebrow}</Eyebrow>}
        <h2 id="como-funciona-titulo" className="font-display text-display-2 tracking-[0.01em]">
          {title}
        </h2>
        <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-0 md:divide-x">
          {steps.map((step, index) => (
            <li key={step.title} className="flex flex-col gap-4 md:px-8 md:first:pl-0 md:last:pr-0">
              <div className="flex items-start justify-between gap-4">
                <div className="bg-primary text-primary-foreground flex size-12 shrink-0 items-center justify-center rounded-md">
                  <step.icon className="size-6" aria-hidden />
                </div>
                <span
                  aria-hidden
                  className="font-display text-display-1 text-muted-foreground/40 leading-none tabular-nums"
                >
                  {index + 1}
                </span>
              </div>
              <div>
                <h3 className="font-display text-display-3 tracking-[0.01em]">{step.title}</h3>
                <p className="text-muted-foreground mt-2">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
