import { AtSign, MessageCircle } from "lucide-react";
import Link from "next/link";

import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/shared/lib/site-links";
import { Button } from "@/shared/ui/button";
import { Container } from "@/shared/ui/container";

import { Eyebrow } from "./eyebrow";

// Contacto (landing): cierre antes del footer. Oscuro en `muted` (carbón), no en rojo: el pack es
// la única superficie roja (VISUAL.md), y carbón lo separa del footer negro. Sin botón rojo:
// escribir no es comprar. El número de WhatsApp no es público (solo llega a quien paga el acceso
// directo), así que el contacto abierto es Instagram; el chat con Sam es /acceso-directo.
export function Contact({ directAccess }: { directAccess: boolean }) {
  return (
    <section
      aria-labelledby="contacto-titulo"
      id="contacto"
      className="dark bg-muted text-foreground py-16 md:py-20"
    >
      <Container className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <Eyebrow className="mb-3">Contacto</Eyebrow>
          <h2 id="contacto-titulo" className="font-display text-display-1 tracking-[0.01em]">
            Escríbeme y damos el siguiente paso
          </h2>
          <p className="text-muted-foreground mt-4 text-lg">
            ¿Dudas sobre qué plan elegir o quieres pasar a un plan personalizado? Escríbeme por
            Instagram y te respondo.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
          <Button asChild size="lg" className="w-full sm:w-auto lg:w-full">
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">
              <AtSign aria-hidden />
              {INSTAGRAM_HANDLE}
              <span className="sr-only"> en Instagram (se abre en otra pestaña)</span>
            </a>
          </Button>
          {directAccess && (
            <Button asChild variant="outline" size="lg" className="w-full sm:w-auto lg:w-full">
              <Link href="/acceso-directo">
                <MessageCircle aria-hidden />
                Chat directo con Sam
              </Link>
            </Button>
          )}
        </div>
      </Container>
    </section>
  );
}
