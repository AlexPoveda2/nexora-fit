"use client";

import { LoaderCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { ErrorState } from "@/shared/ui/error-state";

import { AuthFrame } from "./auth-frame";
import { LoginForm } from "./login-form";
import { useVerifyLink } from "./use-admin-auth";

const LOADING_TEXT = "Revisando el enlace…";
/** Un enlace que la API rechaza por otra razón que vencido (p. ej. cortado por el correo, 422). */
const UNUSABLE_LINK = "No pudimos usar este enlace. Pide uno nuevo.";
/**
 * Al reintentar, el enlace ya no sirve: el primer intento pudo gastarlo (y enviar un código) aunque
 * su respuesta no llegó. Sin el id de ese intento, el código no se puede usar.
 */
const MAYBE_SPENT_LINK =
  "El primer intento pudo usar el enlace aunque no te mostramos la respuesta. Pide uno nuevo.";

/**
 * Sin conexión, la API caída o demasiados intentos: con el mismo token puede salir bien.
 * `CODE_NOT_SENT` (503) no: el enlace ya se gastó y hay que pedir otro.
 */
function isRetryable(error: unknown): boolean {
  if (!(error instanceof AppError)) return true;
  if (error.code === "CODE_NOT_SENT") return false;
  return error.status === 0 || error.status === 429 || error.status >= 500;
}

function linkErrorMessage(error: unknown): string {
  if (error instanceof AppError && ["INVALID_TOKEN", "CODE_NOT_SENT"].includes(error.code)) {
    return errorMessage(error);
  }
  return UNUSABLE_LINK;
}

/**
 * `/admin/login?token=…` (paso 2): valida el enlace del correo, que envía el código de 6 dígitos,
 * y pasa a `/admin/login?desafio=…` (`AdminOtpView`). Si el enlace no sirve, `ErrorState` y el
 * formulario para pedir otro; si falló la red o la API, se puede reintentar.
 */
export function AdminLinkHandler({ token }: { token: string }) {
  const link = useVerifyLink();
  const { mutate } = link;
  // El token sirve una sola vez: nunca dos POST a la vez. Cubre el doble montaje del modo estricto
  // de React en desarrollo (el ref sobrevive) y un doble toque en «Reintentar».
  const inFlight = useRef(false);
  const [retried, setRetried] = useState(false);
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

  if (link.isError && !isRetryable(link.error)) {
    return (
      <AuthFrame title="Pide un enlace nuevo">
        <ErrorState
          message={retried ? MAYBE_SPENT_LINK : linkErrorMessage(link.error)}
          className="py-2"
        />
        <LoginForm />
      </AuthFrame>
    );
  }

  if (link.isError) {
    return (
      <AuthFrame title="No pudimos revisar el enlace">
        <ErrorState
          message={errorMessage(link.error)}
          onRetry={() => {
            setRetried(true);
            send();
          }}
          className="py-2"
        />
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title="Entrar al panel">
      <div className="flex min-h-[30vh] flex-col items-center justify-center gap-3 text-center">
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
    </AuthFrame>
  );
}
