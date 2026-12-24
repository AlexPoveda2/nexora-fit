import type { ProductsRepository } from "@/features/admin/products/application/ports";
import type {
  Product,
  ProductChanges,
  ProductDuration,
} from "@/features/admin/products/domain/product";
import type { StoreSettings } from "@/features/admin/products/domain/store-settings";
import { AppError } from "@/shared/domain/errors";

/**
 * Las 4 duraciones como quedaron al migrar (`DUR-7`): 12 meses a la venta con el precio que tenía,
 * y 1, 3 y 6 meses fuera de la venta con un precio de ejemplo.
 */
function migratedOptions(yearPriceCop: number): ProductDuration[] {
  return [
    { months: 1, accessDays: 30, priceCop: Math.round(yearPriceCop / 12), active: false },
    { months: 3, accessDays: 90, priceCop: Math.round(yearPriceCop / 4), active: false },
    { months: 6, accessDays: 180, priceCop: Math.round(yearPriceCop / 2), active: false },
    { months: 12, accessDays: 365, priceCop: yearPriceCop, active: true },
  ];
}

/** Como los de develop, en el orden de la tienda; Calistenia inactivo para probar ese estado. */
export const sampleProducts: Product[] = [
  {
    id: "p-boxeo",
    slug: "plan-boxeo",
    name: "Plan Boxeo",
    type: "plan",
    priceCop: 160_000,
    accessDays: 365,
    active: true,
    options: migratedOptions(160_000),
  },
  {
    id: "p-calistenia",
    slug: "plan-calistenia",
    name: "Plan Calistenia",
    type: "plan",
    priceCop: 160_000,
    accessDays: 365,
    active: false,
    options: migratedOptions(160_000),
  },
  {
    id: "p-pack",
    slug: "pack-completo",
    name: "Pack completo",
    type: "pack",
    priceCop: 240_000,
    accessDays: 365,
    active: true,
    options: migratedOptions(240_000),
  },
  {
    id: "p-directo",
    slug: "acceso-directo",
    name: "Acceso directo",
    type: "direct_access",
    priceCop: 80_000,
    accessDays: 30,
    active: true,
    options: [],
  },
];

type Method = keyof ProductsRepository;

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** Productos en memoria con los topes de la API (`INVALID_PRODUCT` con `details.field`). */
export class FakeProductsRepository implements ProductsRepository {
  readonly calls: { method: Method; args: unknown[] }[] = [];
  private products: Product[];
  private storeSettings: StoreSettings;
  private readonly errors: Partial<Record<Method, (Error | undefined)[]>>;
  private readonly counts: Partial<Record<Method, number>> = {};

  constructor({
    products = sampleProducts,
    settings = { levelUpDiscountPct: 20 },
    errors = {},
  }: {
    products?: Product[];
    /** Los ajustes de la tienda: 20 % de descuento por subir de nivel, como la API al migrar. */
    settings?: StoreSettings;
    errors?: Partial<Record<Method, (Error | undefined)[]>>;
  } = {}) {
    this.products = clone(products);
    this.storeSettings = { ...settings };
    this.errors = errors;
  }

  callsTo(method: Method) {
    return this.calls.filter((call) => call.method === method).map((call) => call.args);
  }

  private track(method: Method, args: unknown[]) {
    const index = this.counts[method] ?? 0;
    this.counts[method] = index + 1;
    this.calls.push({ method, args });
    const error = this.errors[method]?.[index];
    if (error) throw error;
  }

  async list(): Promise<Product[]> {
    this.track("list", []);
    return clone(this.products);
  }

  async update(id: string, changes: ProductChanges): Promise<Product> {
    this.track("update", [id, clone(changes)]);
    const product = this.products.find((p) => p.id === id);
    if (!product) throw new AppError("NOT_FOUND", 404);
    const { priceCop, accessDays } = changes;
    if (priceCop !== undefined && (priceCop < 1_500 || priceCop > 20_000_000)) {
      throw new AppError("INVALID_PRODUCT", 422, undefined, { field: "price_cop" });
    }
    if (accessDays !== undefined && (accessDays < 1 || accessDays > 3_650)) {
      throw new AppError("INVALID_PRODUCT", 422, undefined, { field: "access_days" });
    }
    const { options, ...rest } = changes;
    if (options) {
      const next = product.options.map((option) => {
        const change = options.find((candidate) => candidate.months === option.months);
        return change ? { ...option, ...change } : option;
      });
      if (next.some((option) => option.priceCop < 1_500 || option.priceCop > 20_000_000)) {
        throw new AppError("INVALID_PRODUCT", 422, undefined, { field: "price_cop" });
      }
      if (!next.some((option) => option.active)) {
        throw new AppError("INVALID_PRODUCT", 422, undefined, { field: "active" });
      }
      product.options = next;
      // La de por defecto: 12 meses, o la más larga a la venta.
      const fallback = [...next].reverse().find((option) => option.active)!;
      const byDefault = next.find((option) => option.months === 12 && option.active) ?? fallback;
      product.priceCop = byDefault.priceCop;
      product.accessDays = byDefault.accessDays;
    }
    Object.assign(product, rest);
    return clone(product);
  }

  async settings(): Promise<StoreSettings> {
    this.track("settings", []);
    return { ...this.storeSettings };
  }

  /** Con el tope de la API: un entero de 0 a 90, si no `INVALID_STORE_SETTINGS`. */
  async updateSettings(changes: StoreSettings): Promise<StoreSettings> {
    this.track("updateSettings", [{ ...changes }]);
    const pct = changes.levelUpDiscountPct;
    if (!Number.isInteger(pct) || pct < 0 || pct > 90) {
      throw new AppError("INVALID_STORE_SETTINGS", 422, undefined, {
        field: "level_up_discount_pct",
      });
    }
    this.storeSettings = { ...changes };
    return { ...this.storeSettings };
  }
}
