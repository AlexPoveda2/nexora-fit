"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";

import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { Button } from "@/shared/ui/button";
import { Container } from "@/shared/ui/container";
import { ErrorState } from "@/shared/ui/error-state";

import { RecoverForm } from "./recover-form";
import { useRedeemMagicLink } from "./use-redeem-magic-link";

function isInvalidToken(error: unknown): boolean {
  return error instanceof AppError && error.code === "INVALID_TOKEN";
}

/**
 * `/acceder?token=…` (spec MagicLinkHandler, planeación §5.6): carga centrada mientras abre la
 * sesión con el enlace del correo. Si el enlace venció o ya se usó, `ErrorState` con el mensaje de
 * `INVALID_TOKEN` y el formulario para pedir otro; otro error se puede reintentar.
 */
export function MagicLinkHandler({ token }: { token: string }) {
  const magicLink = useRedeemMagicLink();
  const { mutate } = magicLink;
  // El token sirve una sola vez: el modo estricto de React monta dos veces en desarrollo y un
  // segundo POST lo encontraría gastado. El ref sobrevive a ese segundo montaje.
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    mutate(token);
  }, [mutate, token]);

  if (magicLink.isError && isInvalidToken(magicLink.error)) {
    return (
      <Container className="py-10 md:py-16">
        <div className="mx-auto flex w-full max-w-md flex-col gap-6">
          <h1 className="font-display text-display-2 tracking-[0.01em]">Pide un enlace nuevo</h1>
          <ErrorState message={errorMessage(magicLink.error)} className="py-2" />
          <RecoverForm />
          <Button asChild variant="link" className="h-11 self-center underline">
            <Link href="/acceder">Ya tengo mi código</Link>
          </Button>
        </div>
      </Container>
    );
  }

  if (magicLink.isError) {
    return (
      <Container className="py-10 md:py-16">
        <div className="mx-auto flex w-full max-w-md flex-col">
          <h1 className="font-display text-display-2 text-center tracking-[0.01em]">
            No pudimos abrir tu sesión
          </h1>
          <ErrorState message={errorMessage(magicLink.error)} onRetry={() => mutate(token)} />
        </div>
      </Container>
    );
  }

  // También tras entrar, mientras llega «Mis planes».
  return (
    <Container className="py-10 md:py-16">
      <div className="mx-auto flex min-h-[50vh] w-full max-w-md flex-col items-center justify-center gap-3 text-center">
        <h1 className="sr-only">Entrar con el enlace del correo</h1>
        <LoaderCircle
          className="text-muted-foreground size-8 motion-safe:animate-spin"
          aria-hidden
        />
        <p role="status" className="text-muted-foreground">
          Abriendo tu sesión…
        </p>
      </div>
    </Container>
  );
}
