import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";

import type { KeySearchQuery } from "../application/ports";
import { DIRECTORY_PAGE_SIZE, KEYS_PAGE_SIZE } from "../domain/key";

export const KEYS_KEY = ["admin", "keys"] as const;
export const keyKey = (id: string) => [...KEYS_KEY, "key", id] as const;

/**
 * Una página del buscador (`['admin', 'keys', 'search', …]`). Mientras llega otra búsqueda se
 * sigue viendo la anterior. Lo escrito puede ser un código (también uno a medio escribir o con un
 * error, que no se reconoce como código): ninguna búsqueda queda en la caché después de dejar de
 * verse (`gcTime: 0`).
 */
export function useKeySearch(query: KeySearchQuery) {
  const { keys } = useContainer();
  return useQuery({
    queryKey: [...KEYS_KEY, "search", query],
    queryFn: () => keys.search(query, KEYS_PAGE_SIZE),
    staleTime: 30_000,
    gcTime: 0,
    placeholderData: keepPreviousData,
  });
}

/**
 * Todos los alumnos que coinciden con `q`, de a una página más cada vez (acceso directo: la lista
 * que se va filtrando mientras se escribe). Como el buscador, lo escrito puede ser un código:
 * no queda en la caché después de dejar de verse (`gcTime: 0`).
 */
export function useKeyDirectory(q: string) {
  const { keys } = useContainer();
  return useInfiniteQuery({
    queryKey: [...KEYS_KEY, "directory", q],
    queryFn: ({ pageParam }) => keys.search({ q, page: pageParam }, DIRECTORY_PAGE_SIZE),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.pageSize < last.total ? last.page + 1 : undefined,
    staleTime: 30_000,
    gcTime: 0,
    placeholderData: keepPreviousData,
  });
}

/**
 * El detalle de un alumno. Trae el cuestionario (datos de salud): no se guarda en la caché al
 * salir de la página (`gcTime: 0`), solo mientras se ve.
 */
export function useKey(id: string) {
  const { keys } = useContainer();
  return useQuery({
    queryKey: keyKey(id),
    queryFn: () => keys.get(id),
    staleTime: 30_000,
    gcTime: 0,
  });
}
