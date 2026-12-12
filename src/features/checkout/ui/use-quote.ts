import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";

/**
 * Precio, crédito y total del producto en la duración elegida (`GET /products/{slug}?months=`;
 * `null`, la de por defecto). Sin caché (`staleTime` 0, planeación front §6): el crédito depende
 * de la sesión del alumno y puede cambiar. Al cambiar de duración se sigue viendo la cotización
 * anterior (`isPlaceholderData`) hasta que llega la nueva: el formulario no se desmonta.
 */
export function useQuote(productSlug: string, months: number | null = null) {
  const { checkout } = useContainer();
  return useQuery({
    queryKey: ["quote", productSlug, months],
    queryFn: () => checkout.quote(productSlug, months),
    staleTime: 0,
    placeholderData: keepPreviousData,
  });
}
