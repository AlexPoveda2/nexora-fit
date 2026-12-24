import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";

import type { ReportRange } from "../domain/sales-report";

import { DASHBOARD_KEY } from "./use-sales-summary";

/**
 * El reporte de un rango (`['admin', 'dashboard', 'report', rango]`, 30 s). Al cambiar de rango se
 * sigue viendo el anterior hasta que llega el nuevo. Cuelga de `['admin', …]`: al anular una orden
 * se vuelve a pedir, igual que los totales del inicio.
 */
export function useSalesReport(range: ReportRange) {
  const { dashboard } = useContainer();
  return useQuery({
    queryKey: [...DASHBOARD_KEY, "report", range],
    queryFn: () => dashboard.report(range),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}
