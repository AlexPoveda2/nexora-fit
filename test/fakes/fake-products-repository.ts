import type { ProductsRepository } from "@/features/admin/products/application/ports";
import type { Product, ProductChanges } from "@/features/admin/products/domain/product";
import { AppError } from "@/shared/domain/errors";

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
  },
  {
    id: "p-calistenia",
    slug: "plan-calistenia",
    name: "Plan Calistenia",
    type: "plan",
    priceCop: 160_000,
    accessDays: 365,
    active: false,
  },
  {
    id: "p-pack",
    slug: "pack-completo",
    name: "Pack completo",
    type: "pack",
    priceCop: 240_000,
    accessDays: 365,
    active: true,
  },
  {
    id: "p-directo",
    slug: "acceso-directo",
    name: "Acceso directo",
    type: "direct_access",
    priceCop: 80_000,
    accessDays: 30,
    active: true,
  },
];

type Method = keyof ProductsRepository;

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** Productos en memoria con los topes de la API (`INVALID_PRODUCT` con `details.field`). */
export class FakeProductsRepository implements ProductsRepository {
  readonly calls: { method: Method; args: unknown[] }[] = [];
  private products: Product[];
  private readonly errors: Partial<Record<Method, (Error | undefined)[]>>;
  private readonly counts: Partial<Record<Method, number>> = {};

  constructor({
    products = sampleProducts,
    errors = {},
  }: { products?: Product[]; errors?: Partial<Record<Method, (Error | undefined)[]>> } = {}) {
    this.products = clone(products);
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
    Object.assign(product, changes);
    return clone(product);
  }
}
