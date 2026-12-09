import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";

import { DIRECT_ACCESS_PAGE_SIZE, type DirectAccessQuery } from "../domain/direct-access";

/**
 * Una página de la lista (`['admin', 'direct-access', filtros]`, 30 s). Mientras llega otra
 * búsqueda o página se sigue viendo la anterior. Trae datos de salud: solo viven en la caché en
 * memoria de la pestaña.
 */
export function useDirectAccessList(query: DirectAccessQuery) {
  const { directAccess } = useContainer();
  return useQuery({
    queryKey: ["admin", "direct-access", query],
    queryFn: () => directAccess.list(query, DIRECT_ACCESS_PAGE_SIZE),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}
