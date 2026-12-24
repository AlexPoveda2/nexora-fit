import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";

import { DIRECT_ACCESS_PAGE_SIZE } from "../domain/direct-access";

/**
 * Quién pagó el acceso directo y coincide con `q`, de a una página más cada vez
 * (`['admin', 'direct-access', 'buyers', q]`, 30 s). Mientras llega otra búsqueda se sigue viendo
 * la anterior.
 */
export function useDirectAccessBuyers(q: string) {
  const { directAccess } = useContainer();
  return useInfiniteQuery({
    queryKey: ["admin", "direct-access", "buyers", q],
    queryFn: ({ pageParam }) =>
      directAccess.list({ q, active: "all", page: pageParam }, DIRECT_ACCESS_PAGE_SIZE),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.pageSize < last.total ? last.page + 1 : undefined,
    staleTime: 30_000,
    // Lo escrito no queda en la caché después de dejar de verse.
    gcTime: 0,
    placeholderData: keepPreviousData,
  });
}
