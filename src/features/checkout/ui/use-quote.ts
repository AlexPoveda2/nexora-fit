import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";
import type { PurchaseLevel } from "@/shared/domain/purchase-levels";

/**
 * Precio, crédito y total del producto en la duración y el nivel elegidos
 * (`GET /products/{slug}?months=&level=`; `null`, la duración por defecto y el Básico). Sin caché (`staleTime` 0, planeación front §6): el crédito depende
 * de la sesión del alumno y puede cambiar. Al cambiar de duración se sigue viendo la cotización
 * anterior (`isPlaceholderData`) hasta que llega la nueva: el formulario no se desmonta.
 * Igual al cambiar de nivel.
 */
export function useQuote(
  productSlug: string,
  months: number | null = null,
  level: PurchaseLevel | null = null,
) {
  const { checkout } = useContainer();
  return useQuery({
    queryKey: ["quote", productSlug, months, level],
    queryFn: () => checkout.quote(productSlug, months, level),
    staleTime: 0,
    placeholderData: keepPreviousData,
  });
}
