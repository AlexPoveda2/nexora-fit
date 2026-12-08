import { useQuery } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";

/**
 * El alumno de la sesión (`GET /me`), 5 min en caché (planeación front §6). `enabled: false` al
 * cerrar la sesión: al vaciar la caché, la consulta montada no vuelve a pedir `/me` (sería un 401).
 */
export function useStudent({ enabled = true }: { enabled?: boolean } = {}) {
  const { access } = useContainer();

  return useQuery({
    queryKey: ["me"],
    queryFn: () => access.me(),
    staleTime: 5 * 60_000,
    enabled,
  });
}
