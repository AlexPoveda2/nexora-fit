import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { filtersFromParams, filtersToParams, type VideoFilters } from "../domain/video-filters";

/**
 * Los filtros de la lista. Arrancan de la URL (volver del detalle o recargar deja la lista igual) y
 * cada cambio la reescribe con `history.replaceState`: no llena el historial ni pide la página otra
 * vez al servidor (Next 15 lo sincroniza con `useSearchParams`).
 */
export function useVideoFilters() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const [filters, setFilters] = useState<VideoFilters>(() =>
    filtersFromParams(new URLSearchParams(searchParams.toString())),
  );

  useEffect(() => {
    const query = filtersToParams(filters).toString();
    const url = query ? `${pathname}?${query}` : pathname;
    if (`${window.location.pathname}${window.location.search}` !== url) {
      window.history.replaceState(window.history.state, "", url);
    }
  }, [filters, pathname]);

  const update = useCallback((next: VideoFilters) => setFilters(next), []);
  return [filters, update] as const;
}
