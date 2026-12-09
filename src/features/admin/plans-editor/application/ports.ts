import type { DayContent } from "../domain/day-draft";
import type { LevelChanges, PlanChanges } from "../domain/plan-public";
import type { RoutinePreview } from "../domain/routine-import";
import type { PlanSummary, PlanTree } from "../domain/plan-tree";
import type { SportOption, VideoResults, VideoSearch } from "../domain/video-search";

/** Lo que cambia de un día sin tocar su contenido (`PATCH /admin/days/{id}`). */
export type DayChanges = {
  title?: string;
  durationMin?: number;
  /** Lleva el día a esa posición (1..N) dentro de su semana y corre los demás. */
  number?: number;
};

/**
 * Editor de planes y rutinas del panel (endpoints §10.3). Toda edición responde con el árbol
 * completo del plan ya guardado: la UI reemplaza su estado con él.
 */
export interface PlansEditorRepository {
  /** Todos los planes, estándar y personalizados, ordenados por nombre (`GET /admin/plans`). */
  list(): Promise<PlanSummary[]>;
  /** El árbol completo (`GET /admin/plans/{id}`). `NOT_FOUND` si no existe. */
  get(planId: string): Promise<PlanTree>;
  /**
   * Agrega una semana al final del nivel: vacía, o copia de otra semana (de este u otro plan)
   * con `copyFrom`. `INVALID_ROUTINE` si ya tiene 52 o la semana de origen no existe.
   */
  addWeek(levelId: string, copyFrom?: string): Promise<PlanTree>;
  /** Borra la semana con su contenido y renumera las siguientes. */
  removeWeek(weekId: string): Promise<PlanTree>;
  /**
   * Agrega un día al final de la semana: vacío («Día N», con los minutos por sesión del nivel) o
   * copia de otro día con `copyFrom`. `INVALID_ROUTINE` si la semana ya tiene 7.
   */
  addDay(weekId: string, copyFrom?: string): Promise<PlanTree>;
  /** Título, duración o posición del día. `INVALID_ROUTINE` fuera de rango. */
  updateDay(dayId: string, changes: DayChanges): Promise<PlanTree>;
  /** Borra el día y renumera los siguientes. Si era el día de ejemplo, el plan queda sin él. */
  removeDay(dayId: string): Promise<PlanTree>;
  /**
   * Guarda el día completo, todo o nada (`PUT /admin/days/{id}/content`). `UNKNOWN_VIDEO_IDS` con
   * `details.video_ids` si algún video no existe; `INVALID_ROUTINE` si pasa un tope.
   */
  saveDayContent(dayId: string, content: DayContent): Promise<PlanTree>;
  /** Videos de la biblioteca para adjuntar (`GET /admin/videos`), los primeros `VIDEO_SEARCH_LIMIT`. */
  searchVideos(search: VideoSearch): Promise<VideoResults>;
  /** Deportes para filtrar el buscador (`GET /admin/sports`). */
  sports(): Promise<SportOption[]>;
  /**
   * Datos públicos del plan (`PATCH /admin/plans/{id}`, parcial). `UNKNOWN_VIDEO_IDS` si la muestra
   * no existe; `INVALID_PLAN` si no está lista, el día es de otro plan o algo está fuera de rango.
   */
  updatePlan(planId: string, changes: PlanChanges): Promise<PlanTree>;
  /** Resumen público de un nivel (`PATCH /admin/levels/{id}`, parcial). */
  updateLevel(levelId: string, changes: LevelChanges): Promise<PlanTree>;
  /** Reemplaza la biblioteca extra del plan (`PUT /admin/plans/{id}/extra-videos`). */
  setExtraVideos(planId: string, videoIds: string[]): Promise<PlanTree>;
  /**
   * Lee una rutina pegada de Google Docs y la devuelve estructurada, **sin guardar nada**
   * (`POST /admin/routines/parse`). Avisa las líneas que no encajan y los videos que no existen.
   */
  parseRoutine(text: string): Promise<RoutinePreview>;
}
