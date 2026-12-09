import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";

import type { KeySearchQuery } from "../application/ports";
import { KEYS_PAGE_SIZE } from "../domain/key";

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
