import type { PlanVideoRef, VideoStatus } from "./plan-tree";

// Buscador de videos del editor (spec `VideoPicker`, TF-38): por ID o título (`q`, la API busca en
// los dos) y por deporte. Sin paginar: muestra los primeros y pide afinar la búsqueda.

/** Cuántos resultados se piden de una vez (`page_size`; la API acepta hasta 100). */
export const VIDEO_SEARCH_LIMIT = 50;
/** Tope de `q` en la API: más largo responde 422. */
export const VIDEO_SEARCH_MAX_LENGTH = 120;

export type VideoSearch = { q: string; sport: string | null };

export type VideoResults = { items: PlanVideoRef[]; total: number };

export type SportOption = { code: string; name: string };

/** Lo que se manda a la API: sin espacios de más y dentro del tope. */
export function toVideoSearch(q: string, sport: string | null): VideoSearch {
  return { q: q.trim().slice(0, VIDEO_SEARCH_MAX_LENGTH), sport };
}

/** El estado se dice con texto, no solo con color (UX.md). */
export const VIDEO_STATUS_LABEL: Record<VideoStatus, string> = {
  draft: "Sin subir",
  processing: "Procesando",
  ready: "Listo",
  failed: "Falló",
};

/** El deporte del plan primero; los demás como los manda la API. */
export function sportsFirst(sports: SportOption[], first: string): SportOption[] {
  const own = sports.filter((sport) => sport.code === first);
  return [...own, ...sports.filter((sport) => sport.code !== first)];
}
