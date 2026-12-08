"use client";

import { Check, CircleAlert, Copy } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";

import { Button } from "@/shared/ui/button";

/** Cuánto dura «Copiado» en el botón antes de volver a «Copiar» (UX.md, código de acceso). */
const COPIED_FEEDBACK_MS = 2_000;

type AccessCodeCardProps = {
  code: string;
  /** Acción principal debajo de «Copiar» («Entrar a mi plan»), si este navegador puede entrar. */
  action?: ReactNode;
};

/**
 * Código de acceso recién creado (spec AccessCodeCard, «Código de acceso» de UX.md): borde de
 * 2 px, el código en monoespaciada y `select-all`, y «Copiar». El código nunca se registra: ni en
 * la consola, ni en herramientas de errores, ni en analítica, ni en el almacenamiento del
 * navegador (guía front §9.1); por eso un fallo al copiar no se reporta, solo se avisa.
 */
export function AccessCodeCard({ code, action }: AccessCodeCardProps) {
  const labelId = useId();
  // Cuenta las copias y no un booleano: copiar otra vez reinicia los 2 s de «Copiado».
  const [copies, setCopies] = useState(0);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  useEffect(() => {
    if (copies === 0) return;
    const timer = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [copies]);

  async function copy() {
    try {
      // Sin HTTPS (o sin permiso) `navigator.clipboard` no existe o rechaza: cae en el catch.
      await navigator.clipboard.writeText(code);
      setCopyFailed(false);
      setCopied(true);
      setCopies((count) => count + 1);
    } catch {
      setCopied(false);
      setCopyFailed(true);
    }
  }

  return (
    <section
      aria-labelledby={labelId}
      className="border-foreground flex w-full flex-col gap-4 rounded-lg border-2 p-5 text-left sm:p-6"
    >
      <div className="flex flex-col gap-1">
        <p id={labelId} className="text-muted-foreground text-sm">
          Tu código de acceso
        </p>
        {/* 2xl en celular: con 3xl y el espaciado de 0,15em el código no cabe en 360 px. */}
        <p
          translate="no"
          className="font-mono text-2xl tracking-[0.15em] tabular-nums select-all min-[400px]:text-3xl"
        >
          {code}
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <Button type="button" variant="outline" className="w-full" onClick={copy}>
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copied ? "Copiado" : "Copiar"}
        </Button>
        <p aria-live="polite" className="sr-only">
          {copied ? "Código copiado" : ""}
        </p>
        {copyFailed ? (
          <p role="alert" className="text-danger flex items-start gap-1.5 text-sm">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            No pudimos copiarlo. Toca el código para seleccionarlo y cópialo a mano.
          </p>
        ) : null}
        {action}
      </div>

      <p className="text-muted-foreground text-sm">
        También te lo enviamos a tu correo. Guárdalo: es tu llave para entrar.
      </p>
    </section>
  );
}
