import { useQuery } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";

/** Query key de `GET /me/overview`: la invalidan el progreso y el cuestionario (planeación front §6). */
export const OVERVIEW_KEY = ["overview"] as const;

/** Lo que pinta /mis-planes, 1 min en caché (planeación front §6). */
export function useOverview() {
  const { student } = useContainer();
  return useQuery({ queryKey: OVERVIEW_KEY, queryFn: () => student.overview(), staleTime: 60_000 });
}
