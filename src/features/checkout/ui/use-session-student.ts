import { useQuery } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";

/**
 * El alumno con sesión en este navegador, o `null` si es un visitante. Cuelga de `["me"]`: al abrir
 * o cerrar una sesión se descarta con las demás consultas del alumno (STUDENT_QUERY_KEYS).
 */
export function useSessionStudent() {
  const { checkout } = useContainer();
  return useQuery({
    queryKey: ["me", "checkout"],
    queryFn: () => checkout.sessionStudent(),
    staleTime: 5 * 60_000,
    // El checkout espera esta respuesta para pintar el formulario: si falla, se compra como
    // visitante sin reintentar.
    retry: false,
  });
}
