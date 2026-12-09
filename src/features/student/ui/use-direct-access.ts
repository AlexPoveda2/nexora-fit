import { useQuery } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";
import { DIRECT_ACCESS_QUERY_KEY } from "@/shared/lib/student-session";

/**
 * El enlace de WhatsApp a Sam (`GET /me/direct-access`), 1 min en caché (planeación front §6).
 * Solo se pide cuando puede venir: con el acceso vigente y el cuestionario enviado.
 */
export function useDirectAccess(enabled: boolean) {
  const { student } = useContainer();
  return useQuery({
    queryKey: DIRECT_ACCESS_QUERY_KEY,
    queryFn: () => student.directAccess(),
    staleTime: 60_000,
    enabled,
  });
}
