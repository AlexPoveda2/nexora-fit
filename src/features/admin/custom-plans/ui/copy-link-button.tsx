"use client";

import { Check, CircleAlert, Copy } from "lucide-react";
import { useEffect, useState } from "react";

import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";

/** Cuánto dura «Link copiado» antes de volver al texto del botón. */
const COPIED_FEEDBACK_MS = 2_000;

/**
 * «Copiar link de pago» (spec `CopyLinkButton`): `cta` a todo el ancho en el celular. Si el
 * navegador no deja copiar (sin HTTPS o sin permiso), lo dice: el link también se ve en el campo
 * de al lado para copiarlo a mano.
 */
export function CopyLinkButton({ url, className }: { url: string; className?: string }) {
  const [copies, setCopies] = useState(0);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (copies === 0) return;
    const timer = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [copies]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setFailed(false);
      setCopied(true);
      setCopies((count) => count + 1);
    } catch {
      setCopied(false);
      setFailed(true);
    }
  }

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Button type="button" variant="cta" className="w-full sm:w-fit" onClick={copy}>
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
        {copied ? "Link copiado" : "Copiar link de pago"}
      </Button>
      <p aria-live="polite" className="sr-only">
        {copied ? "Link de pago copiado" : ""}
      </p>
      {failed ? (
        <p role="alert" className="text-danger flex items-start gap-1.5 text-sm">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          No pudimos copiarlo. Selecciona el link y cópialo a mano.
        </p>
      ) : null}
    </div>
  );
}
