import Image from "next/image";
import Link from "next/link";

import { Button } from "@/shared/ui/button";
import { Container } from "@/shared/ui/container";

import heroImage from "@/shared/ui/images/hero-provisional.jpg";

// Hero de la landing (planeación §3.2, COMPONENTES.md del design system): pantalla completa
// menos la barra fija (h-14 en celular, md:h-16), foto con capa oscura y el texto abajo, sobre
// la zona más oscura («Imágenes» de VISUAL.md).
// La foto es provisional (Unsplash, licencia libre) hasta tener las de Sam (planeación front §8).
// Video del hero (planeación §3.2): aún no hay un clip de Sam, así que queda la foto. Cuando
// llegue (5–10 s, sin sonido) va como <video muted loop playsInline poster={foto}
// preload="none">, sin autoplay con prefers-reduced-motion (guía §8.3, «Movimiento» de
// VISUAL.md), y la foto sigue siendo el poster y el LCP.
export function Hero() {
  return (
    <section
      aria-labelledby="hero-titulo"
      className="dark bg-background text-foreground relative isolate flex min-h-[calc(100svh-3.5rem)] items-end md:min-h-[calc(100svh-4rem)]"
    >
      <Image
        src={heroImage}
        alt=""
        fill
        priority
        // `priority` precarga la foto, pero Next 15 no le pone prioridad alta ni a la precarga ni
        // al <img>; es el elemento del LCP en celular (Lighthouse, TF-13).
        fetchPriority="high"
        sizes="100vw"
        placeholder="blur"
        className="-z-10 object-cover"
      />
      <div
        aria-hidden
        className="from-negro via-negro/70 to-negro/20 absolute inset-0 -z-10 bg-linear-to-t"
      />

      <Container className="py-12 md:py-20">
        <h1 id="hero-titulo" className="font-display text-hero max-w-4xl tracking-[0.01em]">
          Entrena conmigo, estés donde estés
        </h1>
        <p className="mt-4 max-w-xl text-lg">
          Planes de boxeo, calistenia, running y gimnasio con videos de técnica y rutinas listas
          para seguir.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Button asChild variant="cta" size="lg" className="w-full sm:w-auto">
            <Link href="/#deportes">Ver planes</Link>
          </Button>
          <Button asChild variant="secondary" size="lg" className="w-full sm:w-auto">
            <Link href="/acceso-directo">Quiero un plan personalizado</Link>
          </Button>
        </div>
      </Container>
    </section>
  );
}
