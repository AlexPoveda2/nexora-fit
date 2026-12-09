"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { errorMessage } from "@/shared/lib/error-messages";
import { isSessionEnded } from "@/shared/lib/session-routes";
import { STUDENT_HOME_PATH } from "@/shared/lib/student-session";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";

import { QuestionnaireForm } from "./questionnaire-form";
import { useQuestionnaire } from "./use-questionnaire";

/**
 * /mis-planes/cuestionario (planeación §9.3, TF-51): el alumno con acceso directo cuenta su
 * objetivo antes de escribirle a Sam. Si ya lo envió, el formulario llega con sus respuestas.
 */
export function QuestionnaireView() {
  const questionnaire = useQuestionnaire();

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
      {questionnaire.isSuccess ? (
        <QuestionnaireForm saved={questionnaire.data} />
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
