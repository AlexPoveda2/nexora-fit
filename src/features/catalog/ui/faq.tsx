import Link from "next/link";
import type { ReactNode } from "react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/shared/ui/accordion";
import { INSTAGRAM_URL } from "@/shared/lib/site-links";
import { Container } from "@/shared/ui/container";

import { Eyebrow } from "./eyebrow";

// Preguntas de la planeación §3.9, en ese orden. Las respuestas salen de la planeación (§5.2–§5.6
// acceso y dispositivos, §8.2 medios de pago). PROVISIONAL hasta que Sam las confirme
// (planeación front §8): la duración del acceso (la planeación §9.1 la deja "a definir" y
// propone 12 meses), si Wompi acepta tarjetas de fuera de Colombia (§15, pregunta 9), el
// equipo y los reembolsos (pendientes de los textos legales, HUF-5).

type Question = { question: string; answer: ReactNode };

// Los días del acceso directo vienen de /catalog (los mismos que muestra DirectAccessCta); si
// la API no lo ofrece, la respuesta no lo menciona.
function accessDuration(directAccessDays: number | null): Question {
  return {
    question: "¿Por cuánto tiempo tengo acceso?",
    answer: (
      <p>
        A cada plan que compres tienes acceso durante 12 meses desde el día del pago.
        {directAccessDays !== null &&
          ` El acceso directo (chat conmigo) dura ${directAccessDays} días.`}
      </p>
    ),
  };
}

const QUESTIONS: Question[] = [
  {
    question: "¿Cómo accedo después de pagar?",
    answer: (
      <p>
        Apenas se aprueba el pago ves tu código de acceso en pantalla y te llega al correo. Con él
        entras a tus planes desde <Link href="/acceder">Ya tengo código</Link>. Si pagas con PSE o
        Nequi y el pago tarda en confirmarse, el código te llega al correo apenas se apruebe.
      </p>
    ),
  },
  {
    question: "¿Necesito crear una cuenta?",
    answer: (
      <p>
        No, con tu código basta: no hay usuario ni contraseña. Si compras otro plan con el mismo
        correo, se suma a tu mismo código.
      </p>
    ),
  },
  {
    question: "¿Qué pasa si pierdo mi código?",
    answer: (
      <p>
        En <Link href="/acceder">Ya tengo código</Link> toca &quot;¿Perdiste tu código?&quot; y
        escribe el correo con el que compraste: te enviamos el código y un enlace para entrar.
      </p>
    ),
  },
  {
    question: "¿En cuántos dispositivos puedo usarlo?",
    answer: (
      <p>
        En hasta 3 dispositivos a la vez, y en cada uno escribes el código una sola vez. Si entras
        desde un cuarto, se cierra la sesión del más antiguo y te avisamos por correo.
      </p>
    ),
  },
  {
    question: "¿Qué medios de pago aceptan? ¿Puedo pagar desde fuera de Colombia?",
    answer: (
      <p>
        Tarjeta de crédito o débito, PSE, Nequi y Botón Bancolombia, a través de Wompi. El cobro es
        en pesos colombianos. Si estás fuera de Colombia, escríbeme por{" "}
        <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">
          Instagram
        </a>{" "}
        antes de pagar: estamos confirmando qué tarjetas internacionales se aceptan.
      </p>
    ),
  },
  {
    question: "¿Necesito equipo o gimnasio?",
    answer: (
      <p>
        Depende del deporte. En la página de cada plan está el equipo que necesitas; el plan de
        gimnasio sí requiere un gimnasio con máquinas.
      </p>
    ),
  },
  {
    question: "¿Hay reembolsos?",
    answer: (
      <p>
        Las condiciones están en la <Link href="/reembolsos">política de reembolsos</Link>.
      </p>
    ),
  },
];

// Preguntas frecuentes (planeación §3.9, spec Accordion y COMPONENTES.md del design system):
// título a la izquierda y el Accordion de Radix a la derecha desde lg (una columna en celular). Radix da el teclado (Enter/Espacio, flechas,
// Inicio/Fin), `aria-expanded` y `aria-controls`; se abre una a la vez y todas pueden quedar
// cerradas.
export function Faq({ directAccessDays }: { directAccessDays: number | null }) {
  // Mismo orden de la planeación §3.9: la duración va sexta.
  const questions = [
    ...QUESTIONS.slice(0, 5),
    accessDuration(directAccessDays),
    ...QUESTIONS.slice(5),
  ];
  return (
    <section aria-labelledby="faq-titulo" id="preguntas-frecuentes" className="py-16 md:py-24">
      <Container className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
        <div>
          <Eyebrow className="mb-3">Preguntas frecuentes</Eyebrow>
          <h2 id="faq-titulo" className="font-display text-display-1 tracking-[0.01em]">
            Antes de empezar
          </h2>
        </div>
        <Accordion type="single" collapsible className="border-t">
          {questions.map(({ question, answer }) => (
            <AccordionItem key={question} value={question}>
              <AccordionTrigger className="text-base">{question}</AccordionTrigger>
              {/* forceMount: las respuestas cerradas quedan en el HTML para los buscadores
                  (Radix las desmonta si no). Con forceMount Radix ya no las oculta, así que
                  se ocultan con CSS mientras su ítem está cerrado. */}
              <AccordionContent
                forceMount
                className="text-muted-foreground text-base in-data-[state=closed]:hidden"
              >
                {answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Container>
    </section>
  );
}
