import { useQuery } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";

/**
 * Precio, crédito y total del producto (`GET /products/{slug}`). Sin caché (`staleTime` 0,
 * planeación front §6): el crédito depende de la sesión del alumno y puede cambiar.
 */
export function useQuote(productSlug: string) {
  const { checkout } = useContainer();
  return useQuery({
    queryKey: ["quote", productSlug],
    queryFn: () => checkout.quote(productSlug),
    staleTime: 0,
  });
}
