import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";

import { updateProduct } from "../application/use-cases/update-product";
import { updateStoreSettings } from "../application/use-cases/update-store-settings";
import type { Product, ProductDraft } from "../domain/product";
import type { StoreSettings } from "../domain/store-settings";

const PRODUCTS = ["admin", "products"] as const;

/** /admin/productos: lista corta (sin paginar), como las demás listas del panel (30 s). */
export function useProducts() {
  const { products } = useContainer();
  return useQuery({ queryKey: PRODUCTS, queryFn: () => products.list(), staleTime: 30_000 });
}

/**
 * Guarda un producto y lo reemplaza en la lista con lo que devuelve la API. Antes cancela una
 * recarga en curso (traería el valor viejo encima del guardado) y después vuelve a pedir la lista.
 */
export function useUpdateProduct() {
  const { products } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ product, draft }: { product: Product; draft: ProductDraft }) =>
      updateProduct(products, product, draft),
    onMutate: () => queryClient.cancelQueries({ queryKey: PRODUCTS }),
    onSuccess: (saved) => {
      queryClient.setQueryData<Product[]>(PRODUCTS, (list) =>
        list?.map((product) => (product.id === saved.id ? saved : product)),
      );
      return queryClient.invalidateQueries({ queryKey: PRODUCTS });
    },
  });
}

const SETTINGS = ["admin", "store-settings"] as const;

/** Los ajustes de la tienda: el descuento por subir de nivel (politicas.md `NIV-4`). */
export function useStoreSettings() {
  const { products } = useContainer();
  return useQuery({ queryKey: SETTINGS, queryFn: () => products.settings(), staleTime: 30_000 });
}

/** Guarda el descuento escrito y deja en la caché lo que devuelve la API. */
export function useUpdateStoreSettings() {
  const { products } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      current,
      levelUpDiscount,
    }: {
      current: StoreSettings;
      levelUpDiscount: string;
    }) => updateStoreSettings(products, current, levelUpDiscount),
    onMutate: () => queryClient.cancelQueries({ queryKey: SETTINGS }),
    onSuccess: (saved) => queryClient.setQueryData(SETTINGS, saved),
  });
}
