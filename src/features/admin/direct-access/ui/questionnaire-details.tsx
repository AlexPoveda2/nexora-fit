import type { ReactNode } from "react";

import { formatDate } from "@/shared/lib/format-date";

import { FITNESS_LEVEL_LABEL, sportLabel, type BuyerQuestionnaire } from "../domain/direct-access";

/** Las respuestas del cuestionario, para leerlas antes de contestar el WhatsApp. */
export function QuestionnaireDetails({ questionnaire: q }: { questionnaire: BuyerQuestionnaire }) {
  const edited = q.updatedAt !== q.submittedAt;
  return (
    <div className="flex flex-col gap-3">
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[10rem_1fr]">
        <Answer term="Objetivo">{q.goal}</Answer>
        <Answer term="Deportes">{q.sports.map(sportLabel).join(", ")}</Answer>
        <Answer term="Nivel">{FITNESS_LEVEL_LABEL[q.level]}</Answer>
        <Answer term="Días por semana">{q.daysAvailable}</Answer>
        <Answer term="Lesiones">{q.injuries ?? "Ninguna"}</Answer>
        <Answer term="Equipo">
          {q.equipment.length > 0 ? q.equipment.join(", ") : "Sin equipo"}
        </Answer>
        <Answer term="Edad">{`${q.age} años`}</Answer>
      </dl>
      <p className="text-muted-foreground text-xs">
        Enviado el {formatDate(q.submittedAt)}
        {edited ? ` · editado el ${formatDate(q.updatedAt)}` : null}
      </p>
    </div>
  );
}

function Answer({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:contents">
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="break-words whitespace-pre-wrap">{children}</dd>
    </div>
  );
}
