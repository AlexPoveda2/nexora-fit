"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { LANDING_SECTIONS } from "@/shared/lib/site-links";
import { Button } from "@/shared/ui/button";
import { Container } from "@/shared/ui/container";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/shared/ui/sheet";

// Barra superior fija, siempre oscura sin importar el tema de la sección que tiene debajo
// (nexorafit-design-system, components/Header/README.md): fondo sólido siempre, para leerse
// igual en el checkout, /acceder o cualquier página sin hero. La variante transparente sobre el
// hero es de la landing, no de este componente. Al hacer scroll solo se suma una sombra sutil.
// 56 px en celular y 64 px desde md; z-40 para quedar debajo de diálogos, Sheet y menús (z-50).
// Desde lg caben los enlaces a las secciones de la landing (navegación, nunca rojos: «Reglas del
// rojo» de VISUAL.md); entre md y lg solo «Planes». En el celular van en el menú.
// El logo se escribe en minúsculas normales (el lector de pantalla no lo deletrea); Bebas Neue
// ya lo muestra en mayúsculas y `uppercase` lo mantiene así si la fuente no ha cargado.
export function Header() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 8);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`dark bg-background text-foreground px-safe fixed inset-x-0 top-0 z-40 transition-shadow ${
        scrolled ? "shadow-sm" : ""
      }`}
    >
      <Container className="flex h-14 items-center justify-between gap-2 md:h-16">
        <Link
          href="/"
          className="font-display shrink-0 text-2xl tracking-wide whitespace-nowrap uppercase"
        >
          Nexora Fit
        </Link>

        <nav aria-label="Principal" className="hidden items-center gap-1 md:flex">
          <Button asChild variant="ghost" className="lg:hidden">
            <Link href="/#deportes">Planes</Link>
          </Button>
          <ul className="hidden items-center lg:flex">
            {LANDING_SECTIONS.map((section) => (
              <li key={section.href}>
                <Button asChild variant="ghost" className="px-3">
                  <Link href={section.href}>{section.label}</Link>
                </Button>
              </li>
            ))}
          </ul>
          <Button asChild variant="outline" className="ml-2">
            <Link href="/acceder">Ya tengo código</Link>
          </Button>
        </nav>

        {/* 44 px de alto (nunca size="sm" en celular); px-3 para que quepa a 320 px. */}
        <div className="flex items-center gap-1 md:hidden">
          <Button asChild variant="outline" className="px-3">
            <Link href="/acceder">Ya tengo código</Link>
          </Button>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Abrir menú">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent className="dark">
              <SheetHeader>
                <SheetTitle className="font-display text-xl uppercase">Nexora Fit</SheetTitle>
              </SheetHeader>
              <nav aria-label="Menú" className="px-4">
                <ul className="flex flex-col gap-1">
                  {LANDING_SECTIONS.map((section) => (
                    <li key={section.href}>
                      <SheetClose asChild>
                        <Button asChild variant="ghost" className="w-full justify-start">
                          <Link href={section.href}>{section.label}</Link>
                        </Button>
                      </SheetClose>
                    </li>
                  ))}
                </ul>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </Container>
    </header>
  );
}
