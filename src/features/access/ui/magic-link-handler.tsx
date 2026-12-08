"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { STUDENT_HOME_PATH } from "@/shared/lib/student-session";
import { Button } from "@/shared/ui/button";
import { Container } from "@/shared/ui/container";
import { ErrorState } from "@/shared/ui/error-state";

import { RecoverForm } from "./recover-form";
import { useRedeemMagicLink } from "./use-redeem-magic-link";

const LOADING_TEXT = "Abriendo tu sesión…";
/** Un enlace que la API rechaza por otra razón que vencido (p. ej. cortado por el correo, 422). */
const UNUSABLE_LINK = "No pudimos usar este enlace. Pide uno nuevo.";

/** Sin conexión, la API caída o demasiados intentos: con el mismo token puede salir bien. */
function isRetryable(error: unknown): boolean {
  if (!(error instanceof AppError)) return true;
  return error.status === 0 || error.status === 429 || error.status >= 500;
}

function GoToCodeLink() {
  return (
    <Button asChild variant="link" className="h-11 self-center underline">
      <Link href="/acceder">Ya tengo mi código</Link>
    </Button>
  );
}

/**
 * `/acceder?token=…` (spec MagicLinkHandler, planeación §5.6): carga centrada mientras abre la
 * sesión con el enlace del correo. Si el enlace no sirve (vencido, usado o rechazado),
 * `ErrorState` y el formulario para pedir otro; si falló la red o la API, se puede reintentar.
 */
export function MagicLinkHandler({ token }: { token: string }) {
  const magicLink = useRedeemMagicLink();
  const { mutate } = magicLink;
  // El token sirve una sola vez: nunca dos POST a la vez. Cubre el doble montaje del modo estricto
  // de React en desarrollo (el ref sobrevive) y un doble toque en «Reintentar».
  const inFlight = useRef(false);
  const [retried, setRetried] = useState(false);
  // La región viva se llena después de montar: un lector de pantalla anuncia los cambios, no el
  // texto que ya estaba al aparecer.
  const [announce, setAnnounce] = useState(false);

  const send = useCallback(() => {
    if (inFlight.current) return;
    inFlight.current = true;
    mutate(token, {
      onSettled: () => {
        inFlight.current = false;
      },
    });
  }, [mutate, token]);

  useEffect(() => {
    setAnnounce(true);
    send();
  }, [send]);

  if (magicLink.isError && !isRetryable(magicLink.error)) {
    const expired = magicLink.error instanceof AppError && magicLink.error.code === "INVALID_TOKEN";
    return (
      <Container className="py-10 md:py-16">
        <div className="mx-auto flex w-full max-w-md flex-col gap-6">
          <h1 className="font-display text-display-2 tracking-[0.01em]">Pide un enlace nuevo</h1>
          <ErrorState
            message={expired ? errorMessage(magicLink.error) : UNUSABLE_LINK}
            className="py-2"
          />
          {retried && expired ? (
            // Si se perdió la respuesta del primer intento, ese intento pudo gastar el token.
            <p className="text-muted-foreground text-center text-sm">
              Si tu primer intento alcanzó a entrar, tu sesión ya está abierta en{" "}
              <Link href={STUDENT_HOME_PATH} className="text-foreground underline">
                Mis planes
              </Link>
              .
            </p>
          ) : null}
          <RecoverForm />
          <GoToCodeLink />
        </div>
      </Container>
    );
  }

  if (magicLink.isError) {
    return (
      <Container className="py-10 md:py-16">
        <div className="mx-auto flex w-full max-w-md flex-col gap-2">
          <h1 className="font-display text-display-2 text-center tracking-[0.01em]">
            No pudimos abrir tu sesión
          </h1>
          <ErrorState
            message={errorMessage(magicLink.error)}
            onRetry={() => {
              setRetried(true);
              send();
            }}
          />
          <GoToCodeLink />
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
        <p className="text-muted-foreground" aria-hidden>
          {LOADING_TEXT}
        </p>
        <p role="status" className="sr-only">
          {announce ? LOADING_TEXT : null}
        </p>
      </div>
    </Container>
  );
}
