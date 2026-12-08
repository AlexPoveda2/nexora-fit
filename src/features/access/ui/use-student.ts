import { useQuery } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";

/** El alumno de la sesión (`GET /me`), 5 min en caché (planeación front §6). */
export function useStudent() {
  const { access } = useContainer();

  return useQuery({ queryKey: ["me"], queryFn: () => access.me(), staleTime: 5 * 60_000 });
}
