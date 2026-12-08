import {
  hasChanges,
  hasIssues,
  InvalidProductError,
  productChanges,
  validateProduct,
  type Product,
  type ProductDraft,
} from "../../domain/product";
import type { ProductsRepository } from "../ports";

/**
 * Guarda los cambios de un producto: valida con los topes de la API y manda solo lo que cambió.
 * Sin cambios no llama a la API.
 */
export async function updateProduct(
  repository: ProductsRepository,
  product: Product,
  draft: ProductDraft,
): Promise<Product> {
  const issues = validateProduct(draft);
  if (hasIssues(issues)) throw new InvalidProductError(issues);
  const changes = productChanges(draft, product);
  if (!hasChanges(changes)) return product;
  return repository.update(product.id, changes);
}
