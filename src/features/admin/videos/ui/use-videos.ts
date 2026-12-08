import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";

import { VIDEOS_PAGE_SIZE, type VideoFilters } from "../domain/video-filters";

/**
 * Una página de la biblioteca (planeación front §6: `['admin', recurso, filtros]`, 30 s). Mientras
 * llega la página de un filtro nuevo se sigue viendo la anterior, sin saltar a un esqueleto.
 */
export function useVideos(filters: VideoFilters) {
  const { videos } = useContainer();
  return useQuery({
    queryKey: ["admin", "videos", filters],
    queryFn: () => videos.list(filters, VIDEOS_PAGE_SIZE),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}

/**
 * Deportes y categorías de video. Cambian solo cuando se crea o edita una categoría (esa mutación
 * invalida `['admin', 'sports']`), así que duran más que las listas.
 */
export function useSports() {
  const { videos } = useContainer();
  return useQuery({
    queryKey: ["admin", "sports"],
    queryFn: () => videos.sports(),
    staleTime: 5 * 60_000,
  });
}
