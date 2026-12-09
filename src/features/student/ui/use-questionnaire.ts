import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";
import {
  DIRECT_ACCESS_QUERY_KEY,
  OVERVIEW_QUERY_KEY,
  QUESTIONNAIRE_QUERY_KEY,
} from "@/shared/lib/student-session";

import { submitQuestionnaire } from "../application/use-cases/submit-questionnaire";
import type { QuestionnaireAnswers } from "../domain/questionnaire";

/** El cuestionario enviado (`null` si aún no), 1 min en caché (planeación front §6). */
export function useQuestionnaire() {
  const { student } = useContainer();
  return useQuery({
    queryKey: QUESTIONNAIRE_QUERY_KEY,
    queryFn: () => student.getQuestionnaire(),
    staleTime: 60_000,
  });
}

/**
 * Enviar el cuestionario: la caché queda con lo guardado y se vuelven a pedir «Mis planes» y el
 * acceso directo, porque la tarjeta cambia (`questionnaire_completed` y el enlace a Sam).
 */
export function useSubmitQuestionnaire() {
  const { student } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (answers: QuestionnaireAnswers) => submitQuestionnaire(student, answers),
    onSuccess: async (saved) => {
      queryClient.setQueryData(QUESTIONNAIRE_QUERY_KEY, saved);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: OVERVIEW_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: DIRECT_ACCESS_QUERY_KEY }),
      ]);
    },
  });
}
