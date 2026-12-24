import type { Product, ProductChanges } from "../domain/product";
import type { StoreSettings } from "../domain/store-settings";

/** Productos de la tienda en el panel (`/admin/products`). */
export interface ProductsRepository {
  /** Todos, activos o no, en el orden de la tienda (planes, pack, acceso directo, personalizado). */
  list(): Promise<Product[]>;
  /**
   * Cambia precio, duración o si está activo (`PATCH`, parcial) y devuelve el producto. 422
   * `INVALID_PRODUCT` con `details.field` si un valor pasa los topes; 404 si no existe.
   */
  update(id: string, changes: ProductChanges): Promise<Product>;
  /** Los ajustes de la tienda (`GET /admin/settings`): el descuento por subir de nivel. */
  settings(): Promise<StoreSettings>;
  /**
   * Cambia los ajustes (`PATCH /admin/settings`) y los devuelve. 422 `INVALID_STORE_SETTINGS` si el
   * porcentaje no es un entero de 0 a 90.
   */
  updateSettings(changes: StoreSettings): Promise<StoreSettings>;
}
