import { useQuery } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";
import {
  LEVEL_QUERY_KEY,
  PLAN_QUERY_KEY,
  TECHNIQUES_QUERY_KEY,
} from "@/shared/lib/student-session";

import type { LevelName } from "../domain/plan";

import { useLevelSaving } from "./use-day-completion";

/** Encabezado del plan (nombre y niveles): cambia poco, 5 min en caché. */
export function useMyPlan(slug: string) {
  const { student } = useContainer();
  return useQuery({
    queryKey: [...PLAN_QUERY_KEY, slug],
    queryFn: () => student.plan(slug),
    staleTime: 5 * 60_000,
  });
}

/**
 * Semanas, días y rutina de un nivel con el progreso del alumno, 1 min en caché. Mientras un día
 * se guarda no se vuelve a pedir (foco de la ventana, remontar): la respuesta pisaría el cambio
 * optimista. Al terminar, la mutación lo invalida.
 */
export function usePlanLevel(
  slug: string,
  level: LevelName,
  { enabled = true }: { enabled?: boolean } = {},
) {
  const { student } = useContainer();
  const saving = useLevelSaving(slug, level);
  return useQuery({
    queryKey: [...LEVEL_QUERY_KEY, slug, level],
    queryFn: () => student.level(slug, level),
    staleTime: 60_000,
    enabled: enabled && !saving,
  });
}

/**
 * Biblioteca de técnicas del plan (planeación front §6): 10 min en caché. Las miniaturas vienen
 * firmadas por 2 h (`PLAYBACK_URL_LIFETIME` del back) y cargan en diferido al bajar: con la página
 * abierta se renueva cada hora para que un poster no llegue con la firma vencida.
 */
export function usePlanTechniques(slug: string) {
  const { student } = useContainer();
  return useQuery({
    queryKey: [...TECHNIQUES_QUERY_KEY, slug],
    queryFn: () => student.techniques(slug),
    staleTime: 10 * 60_000,
    refetchInterval: 60 * 60_000,
  });
}
