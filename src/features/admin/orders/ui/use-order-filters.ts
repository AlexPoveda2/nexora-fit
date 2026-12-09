import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { looksLikeAccessCode } from "@/features/access";

import { filtersFromParams, filtersToParams, type OrderFilters } from "../domain/order-filters";

import { rememberOrdersListHref } from "./list-return";

/** Lee la URL; un código de acceso en `q` (alguien lo pegó en la URL) se descarta. */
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
    } else if (query !== filtersToParams(filters).toString()) {
      pending.current = [];
      setFilters(readFilters(query));
    }
  }

  useEffect(() => {
    const next = filtersToParams(filters).toString();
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
