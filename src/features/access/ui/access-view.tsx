"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "@/shared/ui/button";
import { Container } from "@/shared/ui/container";

import { RecoverForm } from "./recover-form";
import { RedeemForm } from "./redeem-form";

type Mode = "redeem" | "recover";

const COPY: Record<Mode, { title: string; intro: string }> = {
  redeem: {
    title: "Entra con tu código",
    intro:
      "Escribe el código de acceso que recibiste al comprar para ver tus planes en este dispositivo.",
  },
  recover: {
    title: "Recupera tu acceso",
    intro:
      "Escribe el correo con el que compraste y te enviamos tu código y un enlace para entrar.",
  },
};

/**
 * /acceder (planeación §5.2): tema claro, una columna `max-w-md` centrada (VISUAL.md del design
 * system). Entrar con el código es la forma principal; «¿Perdiste tu código?» cambia a recuperar
 * el acceso por correo en la misma página.
 */
export function AccessView() {
  const [mode, setMode] = useState<Mode>("redeem");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const switched = useRef(false);
  const [recoverOpened, setRecoverOpened] = useState(false);

  // Al cambiar de formulario el contenido se reemplaza: el foco va al título nuevo para que el
  // teclado y el lector de pantalla no queden en un botón que ya no existe. No al cargar.
  useEffect(() => {
    if (switched.current) headingRef.current?.focus();
  }, [mode]);

  function switchTo(next: Mode) {
    switched.current = true;
    if (next === "recover") setRecoverOpened(true);
    setMode(next);
  }

  const { title, intro } = COPY[mode];

  return (
    <Container className="py-10 md:py-16">
      <div className="mx-auto flex w-full max-w-md flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="font-display text-display-2 tracking-[0.01em] outline-none"
          >
            {title}
          </h1>
          <p className="text-muted-foreground">{intro}</p>
        </div>
        {/* Los dos formularios siguen montados al cambiar: volver no borra el código escrito ni
            el captcha que la API ya pidió. El de recuperar se monta la primera vez que se abre,
            para no cargar Turnstile a quien solo entra con su código. */}
        <div hidden={mode !== "redeem"} className="flex flex-col gap-6">
          <RedeemForm />
          <Button
            type="button"
            variant="link"
            className="h-11 self-center underline"
            onClick={() => switchTo("recover")}
          >
            ¿Perdiste tu código?
          </Button>
        </div>
        {recoverOpened ? (
          <div hidden={mode !== "recover"} className="flex flex-col gap-6">
            <RecoverForm />
            <Button
              type="button"
              variant="link"
              className="h-11 self-center underline"
              onClick={() => switchTo("redeem")}
            >
              Ya tengo mi código
            </Button>
          </div>
        ) : null}
      </div>
    </Container>
  );
}
