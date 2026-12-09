"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { errorMessage } from "@/shared/lib/error-messages";
import { isSessionEnded } from "@/shared/lib/session-routes";
import { STUDENT_HOME_PATH } from "@/shared/lib/student-session";
import { cn } from "@/shared/lib/utils";
import { buttonVariants } from "@/shared/ui/button";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";

import { isExpired } from "../domain/overview";

import { QuestionnaireForm } from "./questionnaire-form";
import { useOverview } from "./use-overview";
import { useQuestionnaire } from "./use-questionnaire";

/**
 * /mis-planes/cuestionario (planeación §9.3, TF-51): el alumno con acceso directo cuenta su
 * objetivo antes de escribirle a Sam. Si ya lo envió, el formulario llega con sus respuestas.
 */
export function QuestionnaireView() {
  const questionnaire = useQuestionnaire();
  // Casi siempre ya está en caché (se llega desde «Mis planes»). Sin acceso directo vigente, la API
  // no deja enviar: se ven las respuestas sin poder cambiarlas.
  const directAccess = useOverview().data?.directAccess;
  const readOnly = directAccess !== undefined && (!directAccess || isExpired(directAccess));

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <Link
        href={STUDENT_HOME_PATH}
        className="text-muted-foreground hover:text-foreground -ml-1 inline-flex min-h-11 w-fit items-center gap-1 px-1 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Mis planes
      </Link>
      <div className="flex max-w-xl flex-col gap-2">
        <h1 className="font-display text-display-2 tracking-[0.01em]">Cuestionario</h1>
        <p className="text-muted-foreground">
          Cuéntale a Sam qué buscas antes de escribirle: así la conversación arranca con lo que
          necesitas.
        </p>
      </div>
      {readOnly ? (
        <div className="bg-card flex max-w-xl flex-col gap-3 rounded-lg border p-4" role="status">
          <p className="text-sm">
            Tu acceso directo no está vigente: puedes ver tus respuestas, pero no cambiarlas.
          </p>
          <Link
            href="/acceso-directo"
            className={cn(buttonVariants({ variant: "outline" }), "w-full sm:w-fit")}
          >
            Ver el acceso directo
          </Link>
        </div>
      ) : null}
      {/* Con datos, el formulario sigue montado aunque falle un refetch: no se pierde lo escrito. */}
      {questionnaire.data !== undefined ? (
        <QuestionnaireForm saved={questionnaire.data} readOnly={readOnly} />
      ) : questionnaire.isFetching ||
        questionnaire.isPending ||
        isSessionEnded(questionnaire.error) ? (
        <div className="flex max-w-xl flex-col gap-6" role="status" aria-busy aria-label="Cargando">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : (
        <ErrorState
          message={errorMessage(questionnaire.error)}
          onRetry={() => void questionnaire.refetch()}
        />
      )}
    </div>
  );
}
