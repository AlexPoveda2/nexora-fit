import { VIDEO_STATUSES, type VideoStatus } from "./video";

// Filtros de la lista de videos (`GET /admin/videos`). Viven en la URL de /admin/videos para que
// volver del detalle o recargar deje la lista como estaba.

export const VIDEOS_PAGE_SIZE = 20;
/** Topes de la API (`GET /admin/videos`): más allá responde 422 y la lista no saldría de ahí. */
export const SEARCH_MAX_LENGTH = 120;
const PAGE_MAX = 100_000;

export type VideoFilters = {
  q: string;
  sport: string | null;
  /** Solo con `sport`: la API responde 422 a una categoría sin deporte. */
  category: string | null;
  status: VideoStatus | null;
  page: number;
};

export const NO_VIDEO_FILTERS: VideoFilters = {
  q: "",
  sport: null,
  category: null,
  status: null,
  page: 1,
};

// Nombres en español porque son parte de la URL (guía front §5.2).
const PARAM = {
  q: "q",
  sport: "deporte",
  category: "categoria",
  status: "estado",
  page: "pagina",
} as const;

const CODE = /^[A-Z]{3}$/;

function code(raw: string | null): string | null {
  const value = raw?.trim().toUpperCase() ?? "";
  return CODE.test(value) ? value : null;
}

function isStatus(value: string | null): value is VideoStatus {
  return (VIDEO_STATUSES as readonly (string | null)[]).includes(value);
}

/** Lee los filtros de la URL; lo que no tiene forma válida se ignora en vez de romper la lista. */
export function filtersFromParams(params: URLSearchParams): VideoFilters {
  const sport = code(params.get(PARAM.sport));
  const status = params.get(PARAM.status);
  const page = Number(params.get(PARAM.page));
  return {
    q: (params.get(PARAM.q) ?? "").trim().slice(0, SEARCH_MAX_LENGTH),
    sport,
    category: sport ? code(params.get(PARAM.category)) : null,
    status: isStatus(status) ? status : null,
    page: Number.isInteger(page) && page > 1 ? Math.min(page, PAGE_MAX) : 1,
  };
}

/** La URL de los filtros, sin los vacíos ni la página 1. */
export function filtersToParams(filters: VideoFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q) params.set(PARAM.q, filters.q);
  if (filters.sport) params.set(PARAM.sport, filters.sport);
  if (filters.sport && filters.category) params.set(PARAM.category, filters.category);
  if (filters.status) params.set(PARAM.status, filters.status);
  if (filters.page > 1) params.set(PARAM.page, String(filters.page));
  return params;
}

/**
 * Cambia uno o más filtros y vuelve a la página 1 (la página vieja puede no existir con el filtro
 * nuevo). Cambiar de deporte quita la categoría: las categorías son de cada deporte.
 */
export function withFilters(
  current: VideoFilters,
  changes: Partial<Omit<VideoFilters, "page">>,
): VideoFilters {
  const next = { ...current, ...changes, page: 1 };
  if ("sport" in changes && changes.sport !== current.sport && !("category" in changes)) {
    next.category = null;
  }
  if (!next.sport) next.category = null;
  return next;
}

/** Cuántos filtros del panel están puestos (para «Filtros (2)»); la búsqueda va aparte. */
export function activeFilterCount(filters: VideoFilters): number {
  return [filters.sport, filters.category, filters.status].filter(Boolean).length;
}

export function hasAnyFilter(filters: VideoFilters): boolean {
  return filters.q !== "" || activeFilterCount(filters) > 0;
}

/** Rango que se muestra: «21–40 de 57». `null` si la página no trae nada. */
export function pageRange(page: number, pageSize: number, itemsOnPage: number, total: number) {
  if (itemsOnPage === 0) return null;
  const from = (page - 1) * pageSize + 1;
  return { from, to: from + itemsOnPage - 1, total };
}

export function pageCount(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}
