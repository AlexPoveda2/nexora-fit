import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { Button } from "@/shared/ui/button";
import { Container } from "@/shared/ui/container";

import heroImage from "@/shared/ui/images/hero-provisional.jpg";

// Hero de la landing (planeación §3.2, COMPONENTES.md del design system): pantalla completa
// menos la barra fija (h-14 en celular, md:h-16), foto con capa oscura y el texto abajo, sobre
// la zona más oscura («Imágenes» de VISUAL.md).
// Lleva la bienvenida de Sam («Hola, querido atleta», planeación §3.3) con la última palabra en
// rojo: texto grande (`text-hero`), donde el rojo sobre negro sí pasa AA (VISUAL.md). Un solo
// botón rojo; el otro baja a «Cómo funciona».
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
      <div
        aria-hidden
        className="from-negro/80 absolute inset-0 -z-10 hidden bg-linear-to-r to-transparent md:block"
      />

      <Container className="py-12 md:py-20">
        <p className="border-foreground/40 inline-flex items-center rounded-sm border px-2.5 py-1 text-xs font-semibold tracking-[0.2em] uppercase">
          Entrena online · donde estés
        </p>
        <h1
          id="hero-titulo"
          className="font-display text-hero mt-4 max-w-4xl tracking-[0.01em] text-balance"
        >
          Hola, querido <span className="text-cta">atleta</span>
        </h1>
        <p className="mt-4 max-w-xl text-lg">
          Bienvenido a Nexora Fit: el camino para conseguir tus objetivos, entrenes donde entrenes.
          Elige tu deporte, paga en línea y empieza hoy con videos de técnica y rutinas listas para
          seguir.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Button asChild variant="cta" size="lg" className="w-full sm:w-auto">
            <Link href="/#deportes">
              Ver planes
              <ArrowRight aria-hidden />
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
            <Link href="/#como-funciona">Cómo funciona</Link>
          </Button>
        </div>
      </Container>
    </section>
  );
}
