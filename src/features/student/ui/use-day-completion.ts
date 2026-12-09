import { useIsMutating, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useContainer } from "@/core/use-container";
import { errorMessage } from "@/shared/lib/error-messages";
import { isSessionEnded } from "@/shared/lib/session-routes";
import { LEVEL_QUERY_KEY, OVERVIEW_QUERY_KEY } from "@/shared/lib/student-session";

import { dayCompletedAt, withDayCompletedAt, type LevelName, type PlanLevel } from "../domain/plan";

/** Clave de las mutaciones de progreso de un nivel; con `dayId`, las de ese día. */
export function progressMutationKey(slug: string, level: LevelName, dayId?: string) {
  return dayId ? ["progress", slug, level, dayId] : ["progress", slug, level];
}

/** Días del nivel guardándose ahora: mientras haya alguno, el nivel no se vuelve a pedir. */
export function useLevelSaving(slug: string, level: LevelName): boolean {
  return useIsMutating({ mutationKey: progressMutationKey(slug, level) }) > 0;
}

/**
 * «Día completado» con actualización optimista (UX.md): el nivel en caché cambia al instante; si
 * la API falla, ese día vuelve a lo que tenía y sale un aviso. Al terminar se invalida el overview
 * (el avance de /mis-planes) y, si no queda otro día guardándose, el nivel.
 */
export function useDayCompletion(slug: string, level: LevelName, dayId: string) {
  const { student } = useContainer();
  const queryClient = useQueryClient();
  const levelKey = [...LEVEL_QUERY_KEY, slug, level];
  const mutationKey = progressMutationKey(slug, level, dayId);
  // En la caché del QueryClient, no en el componente: sobrevive a que la semana se cierre y se
  // vuelva a abrir (el Accordion desmonta los días) con la petición en vuelo.
  const saving = useIsMutating({ mutationKey }) > 0;

  const mutation = useMutation({
    mutationKey,
    // Sin red, TanStack pausaría la mutación (networkMode "online"): el día quedaría marcado sin
    // aviso. Así falla, se revierte y avisa.
    networkMode: "always",
    mutationFn: (completed: boolean) =>
      completed ? student.markDay(dayId) : student.unmarkDay(dayId),
    onMutate: async (completed) => {
      // Que un GET del nivel en vuelo no pise el cambio optimista al llegar.
      await queryClient.cancelQueries({ queryKey: levelKey });
      const current = queryClient.getQueryData<PlanLevel>(levelKey);
      const previous = current ? dayCompletedAt(current, dayId) : undefined;
      if (!current || previous === undefined) return { previous, optimistic: undefined };
      // Remarcar conserva la fecha del primer PUT, como la API.
      const optimistic = completed ? (previous ?? new Date().toISOString()) : null;
      queryClient.setQueryData(levelKey, withDayCompletedAt(current, dayId, optimistic));
      return { previous, optimistic };
    },
    onError: (error, _completed, context) => {
      // Solo este día (otro marcado mientras tanto conserva su cambio) y solo si sigue con el
      // valor optimista: si ya llegó un dato más nuevo, no se pisa con el viejo.
      if (context && context.previous !== undefined) {
        const { previous, optimistic } = context;
        queryClient.setQueryData<PlanLevel>(levelKey, (current) =>
          current && dayCompletedAt(current, dayId) === optimistic
            ? withDayCompletedAt(current, dayId, previous)
            : current,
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
      if (queryClient.isMutating({ mutationKey: progressMutationKey(slug, level) }) === 1) {
        void queryClient.invalidateQueries({ queryKey: levelKey });
      }
    },
  });

  return { ...mutation, saving };
}
