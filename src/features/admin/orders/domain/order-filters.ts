import { isOrderStatus, type OrderStatus } from "./order";

// Filtros de la lista de órdenes (`GET /admin/orders`). Viven en la URL de /admin/ordenes para que
// volver del detalle o recargar deje la lista como estaba, y para que el inicio enlace a «las
// ventas de hoy». La búsqueda (referencia, correo o nombre) también, salvo si puede ser un código
// de acceso, aunque sea a medias: esa no se escribe en la URL (`useOrderFilters`, contrato §10.7).

export const ORDERS_PAGE_SIZE = 20;
export const SEARCH_MAX_LENGTH = 120;
const PAGE_MAX = 100_000;

export type OrderFilters = {
  q: string;
  status: OrderStatus | null;
  /** UUID del producto (el de `GET /admin/products`), no el slug. */
  productId: string | null;
  /** Días `YYYY-MM-DD` de Colombia, los dos incluidos. */
  from: string | null;
  to: string | null;
  page: number;
};

export const NO_ORDER_FILTERS: OrderFilters = {
  q: "",
  status: null,
  productId: null,
  from: null,
  to: null,
  page: 1,
};

// Nombres en español porque son parte de la URL (guía front §5.2).
const PARAM = {
  q: "q",
  status: "estado",
  productId: "producto",
  from: "desde",
  to: "hasta",
  page: "pagina",
} as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Un día real `YYYY-MM-DD` (no `2026-02-30`): la API responde 422 a uno imposible. */
export function isDay(value: string | null): value is string {
  const match = value ? DAY.exec(value) : null;
  if (!match) return false;
  const [y, m, d] = match.slice(1).map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Lee los filtros de la URL; lo que no tiene forma válida se ignora en vez de romper la lista. */
export function filtersFromParams(params: URLSearchParams): OrderFilters {
  const status = params.get(PARAM.status);
  const productId = params.get(PARAM.productId);
  const from = params.get(PARAM.from);
  const to = params.get(PARAM.to);
  const page = Number(params.get(PARAM.page));
  return {
    q: (params.get(PARAM.q) ?? "").trim().slice(0, SEARCH_MAX_LENGTH),
    status: isOrderStatus(status) ? status : null,
    productId: productId && UUID.test(productId) ? productId.toLowerCase() : null,
    from: isDay(from) ? from : null,
    to: isDay(to) ? to : null,
    page: Number.isInteger(page) && page > 1 ? Math.min(page, PAGE_MAX) : 1,
  };
}

/** La URL de los filtros, sin los vacíos ni la página 1. */
export function filtersToParams(filters: Partial<OrderFilters>): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q) params.set(PARAM.q, filters.q);
  if (filters.status) params.set(PARAM.status, filters.status);
  if (filters.productId) params.set(PARAM.productId, filters.productId);
  if (filters.from) params.set(PARAM.from, filters.from);
  if (filters.to) params.set(PARAM.to, filters.to);
  if (filters.page && filters.page > 1) params.set(PARAM.page, String(filters.page));
  return params;
}

/** Cambia uno o más filtros y vuelve a la página 1 (la página vieja puede no existir). */
export function withFilters(
  current: OrderFilters,
  changes: Partial<Omit<OrderFilters, "page">>,
): OrderFilters {
  return { ...current, ...changes, page: 1 };
}

/** Cuántos filtros del panel están puestos (para «Filtros (2)»); la búsqueda va aparte. */
export function activeFilterCount(filters: OrderFilters): number {
  return [filters.status, filters.productId, filters.from, filters.to].filter(Boolean).length;
}

export function hasAnyFilter(filters: OrderFilters): boolean {
  return filters.q !== "" || activeFilterCount(filters) > 0;
}

/** «Desde» después de «Hasta»: la API no devuelve nada en ese rango. */
export const isInvertedRange = (filters: OrderFilters) =>
  filters.from !== null && filters.to !== null && filters.from > filters.to;

/** Rango que se muestra: «21–40 de 57». `null` si la página no trae nada. */
export function pageRange(page: number, pageSize: number, itemsOnPage: number, total: number) {
  if (itemsOnPage === 0) return null;
  const from = (page - 1) * pageSize + 1;
  return { from, to: from + itemsOnPage - 1, total };
}

export const pageCount = (total: number, pageSize: number) =>
  Math.max(1, Math.ceil(total / pageSize));
