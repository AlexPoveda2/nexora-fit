"use client";

import { ExternalLink, MessageCircle } from "lucide-react";
import Link from "next/link";

import { errorMessage } from "@/shared/lib/error-messages";
import { isSessionEnded } from "@/shared/lib/session-routes";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Button, buttonVariants } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";

import {
  daysLeftLabel,
  isExpired,
  isRunningOut,
  type DirectAccessStatus,
} from "../domain/overview";

import { useDirectAccess } from "./use-direct-access";

const QUESTIONNAIRE_PATH = "/mis-planes/cuestionario";

/**
 * «Habla con Sam» (spec `DirectAccessCard`) con los días restantes: insignia `warning` con 3 o
 * menos. Vigente y sin cuestionario, invita a llenarlo (TF-51). Con él enviado, «Escribirle a Sam
 * por WhatsApp» (TF-52) y editar las respuestas. El número de Sam solo lo entrega
 * `GET /me/direct-access` (`whatsapp_url`) a quien pagó y llenó el cuestionario: sin enlace, no
 * hay botón. Esta tarjeta solo existe en el área del alumno, nunca en páginas públicas.
 */
export function DirectAccessCard({ status }: { status: DirectAccessStatus }) {
  const canChat = !isExpired(status) && status.questionnaireCompleted;
  return (
    <article
      aria-labelledby="acceso-directo-titulo"
      className="bg-card text-card-foreground flex flex-col gap-3 rounded-lg border p-4 md:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageCircle className="size-5 shrink-0" aria-hidden />
          <h2 id="acceso-directo-titulo" className="text-xl font-semibold">
            Habla con Sam
          </h2>
        </div>
        <Badge variant={isRunningOut(status) ? "warning" : "neutral"}>
          {daysLeftLabel(status)}
        </Badge>
      </div>
      {!isExpired(status) ? (
        <>
          <p className="text-muted-foreground text-sm">
            {status.questionnaireCompleted
              ? "Tienes acceso directo: chat con Sam para armar tu plan personalizado."
              : "Llena el cuestionario para que Sam conozca tu objetivo antes de escribirle."}
          </p>
          {canChat ? <WhatsappButton /> : null}
          {status.questionnaireCompleted ? (
            <Link
              href={QUESTIONNAIRE_PATH}
              className="text-muted-foreground hover:text-foreground inline-flex min-h-11 w-fit items-center text-sm underline underline-offset-4 hover:no-underline"
            >
              Editar mis respuestas
            </Link>
          ) : (
            <Link
              href={QUESTIONNAIRE_PATH}
              className={cn(buttonVariants({ variant: "default" }), "w-full sm:w-fit")}
            >
              Llenar cuestionario
            </Link>
          )}
        </>
      ) : (
        <>
          <p className="text-muted-foreground text-sm">
            Tu acceso directo venció. Si quieres seguir hablando con Sam, puedes volver a tomarlo.
          </p>
          <Link
            href="/acceso-directo"
            className={cn(buttonVariants({ variant: "outline" }), "w-full sm:w-fit")}
          >
            Ver el acceso directo
          </Link>
        </>
      )}
    </article>
  );
}

/** El enlace sale tal cual de la API; mientras carga, un esqueleto en su lugar. */
function WhatsappButton() {
  const detail = useDirectAccess();
  if (detail.data) {
    const url = detail.data.whatsappUrl;
    // Sin enlace (p. ej. la API aún no tiene el número de Sam) no hay botón ni se arma uno.
    if (!url) {
      return (
        <p className="text-muted-foreground text-sm">
          El botón para escribirle a Sam aparece aquí apenas esté disponible.
        </p>
      );
    }
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(buttonVariants({ variant: "default" }), "w-full sm:w-fit")}
      >
        <MessageCircle aria-hidden />
        Escribirle a Sam por WhatsApp
        <ExternalLink className="size-4" aria-hidden />
        <span className="sr-only">(se abre en otra pestaña)</span>
      </a>
    );
  }
  if (detail.isPending || detail.isFetching || isSessionEnded(detail.error)) {
    return (
      <Skeleton
        className="h-11 w-full sm:w-80"
        role="status"
        aria-label="Cargando el enlace a Sam"
      />
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3" role="alert">
      <p className="text-muted-foreground text-sm">{errorMessage(detail.error)}</p>
      <Button variant="ghost" onClick={() => void detail.refetch()}>
        Reintentar
      </Button>
    </div>
  );
}
