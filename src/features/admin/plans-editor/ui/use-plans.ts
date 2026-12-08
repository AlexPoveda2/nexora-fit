import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";

import type { PlansEditorRepository } from "../application/ports";
import { saveDay } from "../application/use-cases/save-day";
import { saveLevelSummary, savePlanPublic } from "../application/use-cases/save-plan-public";
import type { DayDraft } from "../domain/day-draft";
import type { LevelDraft, PlanPublicDraft } from "../domain/plan-public";
import type { Level, PlanTree } from "../domain/plan-tree";
import type { VideoSearch } from "../domain/video-search";

export const planKey = (id: string) => ["admin", "plan", id] as const;
const PLANS = ["admin", "plans"] as const;

/** `/admin/planes`: lista corta (sin paginar), como las demás listas del panel (30 s). */
export function usePlans() {
  const { plansEditor } = useContainer();
  return useQuery({ queryKey: PLANS, queryFn: () => plansEditor.list(), staleTime: 30_000 });
}

/** El árbol del plan. Cada edición lo reemplaza con el que devuelve la API. */
export function usePlan(id: string) {
  const { plansEditor } = useContainer();
  return useQuery({
    queryKey: planKey(id),
    queryFn: () => plansEditor.get(id),
    staleTime: 30_000,
  });
}

/**
 * Una edición del árbol (semanas, días…): la API responde con el árbol completo ya guardado, así
 * que se pinta desde ahí sin pedirlo de nuevo (endpoints §10.3).
 */
export function usePlanEdit<Variables>(
  planId: string,
  edit: (repository: PlansEditorRepository, variables: Variables) => Promise<PlanTree>,
) {
  const { plansEditor } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: Variables) => edit(plansEditor, variables),
    // Las ediciones de un plan (árbol, día, datos públicos, niveles, extras) van de una en una:
    // cada respuesta trae el árbol entero y, en paralelo, una vieja podría llegar al final.
    scope: { id: `plan:${planId}` },
    // Un GET que ya estaba en camino traería el árbol de antes y taparía lo recién guardado.
    onMutate: () => queryClient.cancelQueries({ queryKey: planKey(planId) }),
    onSuccess: (tree) => queryClient.setQueryData(planKey(planId), tree),
  });
}

/** Guardar un día con un solo `PUT` (caso de uso `saveDay`, que valida antes). */
export function useSaveDay(planId: string) {
  return usePlanEdit(planId, (repository, { dayId, draft }: { dayId: string; draft: DayDraft }) =>
    saveDay(repository, dayId, draft),
  );
}

/** Resultados del buscador de videos. Mientras llega la búsqueda nueva se ven los anteriores. */
export function useVideoSearch(search: VideoSearch, enabled: boolean) {
  const { plansEditor } = useContainer();
  return useQuery({
    queryKey: ["admin", "plans-editor", "videos", search.q, search.sport] as const,
    queryFn: () => plansEditor.searchVideos(search),
    enabled,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}

/** Deportes para filtrar el buscador; cambian poco (5 min). */
export function useSports(enabled: boolean) {
  const { plansEditor } = useContainer();
  return useQuery({
    queryKey: ["admin", "plans-editor", "sports"] as const,
    queryFn: () => plansEditor.sports(),
    enabled,
    staleTime: 5 * 60_000,
  });
}

/** Datos públicos del plan: valida y manda solo lo que cambió (`savePlanPublic`). */
export function useSavePlanPublic(plan: PlanTree) {
  return usePlanEdit(plan.id, (repository, draft: PlanPublicDraft) =>
    savePlanPublic(repository, plan, draft),
  );
}

/** Resumen público de un nivel (`saveLevelSummary`). */
export function useSaveLevelSummary(plan: PlanTree) {
  return usePlanEdit(plan.id, (repository, { level, draft }: { level: Level; draft: LevelDraft }) =>
    saveLevelSummary(repository, plan, level, draft),
  );
}

/** Reemplaza la biblioteca extra del plan. */
export function useSetExtraVideos(planId: string) {
  return usePlanEdit(planId, (repository, videoIds: string[]) =>
    repository.setExtraVideos(planId, videoIds),
  );
}
