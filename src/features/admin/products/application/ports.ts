import type { Product, ProductChanges } from "../domain/product";

/** Productos de la tienda en el panel (`/admin/products`). */
export interface ProductsRepository {
  /** Todos, activos o no, en el orden de la tienda (planes, pack, acceso directo, personalizado). */
  list(): Promise<Product[]>;
  /**
   * Cambia precio, duración o si está activo (`PATCH`, parcial) y devuelve el producto. 422
   * `INVALID_PRODUCT` con `details.field` si un valor pasa los topes; 404 si no existe.
   */
  update(id: string, changes: ProductChanges): Promise<Product>;
}
