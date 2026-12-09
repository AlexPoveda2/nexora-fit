import { useQuery } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";
import { OVERVIEW_QUERY_KEY } from "@/shared/lib/student-session";

/** Lo que pinta /mis-planes, 1 min en caché (planeación front §6). */
export function useOverview() {
  const { student } = useContainer();
  return useQuery({
    queryKey: OVERVIEW_QUERY_KEY,
    queryFn: () => student.overview(),
    staleTime: 60_000,
  });
}
