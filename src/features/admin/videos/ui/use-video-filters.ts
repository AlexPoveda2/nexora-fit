import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { filtersFromParams, filtersToParams, type VideoFilters } from "../domain/video-filters";

/**
 * Los filtros de la lista. Arrancan de la URL (volver del detalle o recargar deja la lista igual) y
 * cada cambio la reescribe con `history.replaceState`: no llena el historial ni pide la página otra
 * vez al servidor (Next 15 lo sincroniza con `useSearchParams`). Si la URL cambia por fuera sin
 * desmontar la página (el enlace «Videos» de la navegación estando en /admin/videos?deporte=BOX),
 * los filtros la siguen.
 */
export function useVideoFilters() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const query = searchParams.toString();
  const [filters, setFilters] = useState<VideoFilters>(() =>
    filtersFromParams(new URLSearchParams(query)),
  );
  const [seenQuery, setSeenQuery] = useState(query);
  if (query !== seenQuery) {
    setSeenQuery(query);
    // La URL que escribe este mismo hook no cambia nada; otra, sí.
    if (query !== filtersToParams(filters).toString()) {
      setFilters(filtersFromParams(new URLSearchParams(query)));
    }
  }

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
