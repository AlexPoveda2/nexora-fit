"use client";

import { CircleAlert, LoaderCircle } from "lucide-react";
import Link from "next/link";

import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { Button } from "@/shared/ui/button";

import { useStartSession } from "./use-start-session";

/**
 * `cta lg` «Entrar a mi plan» de la tarjeta del código (UX.md, código de acceso). Solo se muestra
 * si la API dice que este navegador puede abrir la sesión (`canStartSession`).
 */
export function EnterPlanButton() {
  const startSession = useStartSession();
  // Tras entrar, el botón sigue cargando mientras el router cambia de página: un segundo toque no
  // debe pedir otra sesión.
  const busy = startSession.isPending || startSession.isSuccess;
  // Si la API no deja abrir la sesión desde aquí, volver a tocar fallaría igual: el camino es
  // entrar con el código (el de la tarjeta o el del correo).
  const notAllowed =
    startSession.error instanceof AppError &&
    startSession.error.code === "CHECKOUT_SESSION_NOT_ALLOWED";

  return (
    <div className="flex w-full flex-col gap-2">
      <Button
        type="button"
        variant="cta"
        size="lg"
        className="w-full"
        disabled={busy}
        onClick={() => startSession.mutate()}
      >
        {busy ? (
          <>
            <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
            Entrando…
          </>
        ) : (
          "Entrar a mi plan"
        )}
      </Button>
      {startSession.isError ? (
        <p role="alert" className="text-danger flex items-start gap-1.5 text-left text-sm">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {errorMessage(startSession.error)}
        </p>
      ) : null}
      {notAllowed ? (
        <Button asChild variant="outline" size="lg" className="w-full">
          <Link href="/acceder">Entrar con mi código</Link>
        </Button>
      ) : null}
    </div>
  );
}
