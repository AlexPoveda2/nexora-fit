import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { looksLikeAccessCode, mightBeAccessCode } from "@/features/access";

import { filtersFromParams, filtersToParams, type OrderFilters } from "../domain/order-filters";

import { rememberOrdersListHref } from "./list-return";

/**
 * La URL de los filtros: una búsqueda que puede ser un código de acceso, aunque esté a medias
 * (`NXF-7KQ4-P9`), se queda fuera (contrato §10.7). Se sigue buscando con ella, pero solo en
 * memoria: no queda en la URL, el historial ni el enlace de vuelta del detalle. Sin la búsqueda,
 * la página tampoco va: la página 3 de esa búsqueda no es la 3 de la lista completa.
 */
function urlQuery(filters: OrderFilters): string {
  const safe = mightBeAccessCode(filters.q) ? { ...filters, q: "", page: 1 } : filters;
  return filtersToParams(safe).toString();
}

/**
 * Lee la URL. Un código completo en `q` (alguien lo pegó en la URL) se descarta: no se busca. Lo
 * demás se busca, y si puede ser un pedazo de código, `urlQuery` lo saca de la URL al reescribirla.
 */
function readFilters(query: string): OrderFilters {
  const filters = filtersFromParams(new URLSearchParams(query));
  return looksLikeAccessCode(filters.q) ? { ...filters, q: "" } : filters;
}

/**
 * Los filtros de la lista. Arrancan de la URL (volver del detalle, recargar o llegar desde el
 * inicio deja la lista igual) y cada cambio la reescribe con `history.replaceState`: no llena el
 * historial ni pide la página otra vez al servidor (como `useVideoFilters`). Si la URL cambia por
 * fuera sin desmontar la página (el enlace «Ventas» de la navegación), los filtros la siguen.
 *
 * Next sincroniza `useSearchParams` con un poco de retraso: si se cambian dos filtros seguidos, la
 * URL del primero puede llegar después de escribir la del segundo. Las URL que escribió este hook
 * y todavía no se han visto se recuerdan en orden, para no tomar una vieja como navegación externa.
 */
export function useOrderFilters() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const query = searchParams.toString();
  const [filters, setFilters] = useState<OrderFilters>(() => readFilters(query));
  const [seenQuery, setSeenQuery] = useState(query);
  const pending = useRef<string[]>([]);
  if (query !== seenQuery) {
    setSeenQuery(query);
    const own = pending.current.indexOf(query);
    if (own >= 0) {
      // Una URL que escribió este mismo hook: no cambia nada.
      pending.current = pending.current.slice(own + 1);
    } else if (query !== urlQuery(filters)) {
      pending.current = [];
      setFilters(readFilters(query));
    }
  }

  useEffect(() => {
    const next = urlQuery(filters);
    const url = next ? `${pathname}?${next}` : pathname;
    rememberOrdersListHref(url);
    if (`${window.location.pathname}${window.location.search}` !== url) {
      pending.current.push(next);
      window.history.replaceState(window.history.state, "", url);
    }
  }, [filters, pathname]);

  const update = useCallback((next: OrderFilters) => setFilters(next), []);
  return [filters, update] as const;
}
