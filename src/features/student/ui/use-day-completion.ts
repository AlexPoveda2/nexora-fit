import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useContainer } from "@/core/use-container";
import { errorMessage } from "@/shared/lib/error-messages";
import { isSessionEnded } from "@/shared/lib/session-routes";
import { LEVEL_QUERY_KEY, OVERVIEW_QUERY_KEY } from "@/shared/lib/student-session";

import { dayCompletedAt, withDayCompletedAt, type LevelName, type PlanLevel } from "../domain/plan";

/**
 * «Día completado» con actualización optimista (UX.md): el nivel en caché cambia al instante; si
 * la API falla, ese día vuelve a lo que tenía y sale un aviso. Al terminar se invalida el overview
 * (el avance de /mis-planes) y, si no queda otro día guardándose, el nivel.
 */
export function useDayCompletion(slug: string, level: LevelName, dayId: string) {
  const { student } = useContainer();
  const queryClient = useQueryClient();
  const levelKey = [...LEVEL_QUERY_KEY, slug, level];
  const mutationKey = ["progress", slug, level];

  return useMutation({
    mutationKey,
    mutationFn: (completed: boolean) =>
      completed ? student.markDay(dayId) : student.unmarkDay(dayId),
    onMutate: async (completed) => {
      // Que un GET del nivel en vuelo no pise el cambio optimista al llegar.
      await queryClient.cancelQueries({ queryKey: levelKey });
      const current = queryClient.getQueryData<PlanLevel>(levelKey);
      const previous = current ? dayCompletedAt(current, dayId) : undefined;
      if (current && previous !== undefined) {
        // Remarcar conserva la fecha del primer PUT, como la API.
        const completedAt = completed ? (previous ?? new Date().toISOString()) : null;
        queryClient.setQueryData(levelKey, withDayCompletedAt(current, dayId, completedAt));
      }
      return { previous };
    },
    onError: (error, _completed, context) => {
      // Solo este día: otro que se marcó mientras tanto conserva su cambio.
      const previous = context?.previous;
      if (previous !== undefined) {
        queryClient.setQueryData<PlanLevel>(levelKey, (current) =>
          current ? withDayCompletedAt(current, dayId, previous) : current,
        );
      }
      // Con la sesión vencida, el 401 global ya lleva a /acceder.
      if (!isSessionEnded(error)) {
        toast.error("No se guardó el día", { description: errorMessage(error) });
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: OVERVIEW_QUERY_KEY });
      // La que termina aún cuenta: 1 = no queda otra. Refetch antes pisaría su estado optimista.
      if (queryClient.isMutating({ mutationKey }) === 1) {
        void queryClient.invalidateQueries({ queryKey: levelKey });
      }
    },
  });
}
