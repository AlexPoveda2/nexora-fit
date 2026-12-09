import { useQuery } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";

/**
 * `['admin', 'dashboard']`. Una orden anulada deja de contar en los totales: quien anula (las
 * órdenes del panel, TF-60) lo invalida con esta clave, que sale por el `index.ts` de la feature.
 */
export const DASHBOARD_KEY = ["admin", "dashboard"] as const;

/**
 * Inicio del panel (30 s, como las demás consultas del panel). Se vuelve a pedir al volver a la
 * pestaña: Sam lo abre en el celular para ver cómo va el día.
 */
export function useSalesSummary() {
  const { dashboard } = useContainer();
  return useQuery({
    queryKey: DASHBOARD_KEY,
    queryFn: () => dashboard.get(),
    staleTime: 30_000,
  });
}
