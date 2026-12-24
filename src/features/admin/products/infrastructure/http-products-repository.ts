import type { AxiosInstance } from "axios";

import type { components } from "@/shared/infrastructure/api/schema";

import type { ProductsRepository } from "../application/ports";
import type { Product, ProductChanges } from "../domain/product";
import type { StoreSettings } from "../domain/store-settings";

type AdminProductResponse = components["schemas"]["AdminProductResponse"];
type UpdateProductRequest = components["schemas"]["UpdateProductRequest"];
type DurationChangeRequest = components["schemas"]["DurationChangeRequest"];
type StoreSettingsResponse = components["schemas"]["StoreSettingsResponse"];
type UpdateStoreSettingsRequest = components["schemas"]["UpdateStoreSettingsRequest"];

const toSettings = (data: StoreSettingsResponse): StoreSettings => ({
  levelUpDiscountPct: data.level_up_discount_pct,
});

function toProduct(data: AdminProductResponse): Product {
  return {
    id: data.id,
    slug: data.slug,
    name: data.name,
    type: data.type,
    priceCop: data.price_cop,
    accessDays: data.access_days,
    active: data.active,
    options: data.options.map((option) => ({
      months: option.months,
      accessDays: option.access_days,
      priceCop: option.price_cop,
      active: option.active,
    })),
  };
}

export class HttpProductsRepository implements ProductsRepository {
  constructor(private readonly http: AxiosInstance) {}

  async list(): Promise<Product[]> {
    const { data } = await this.http.get<AdminProductResponse[]>("/api/v1/admin/products");
    return data.map(toProduct);
  }

  async update(id: string, changes: ProductChanges): Promise<Product> {
    // La API es estricta: solo los campos que vienen, con números y booleanos JSON de verdad.
    const body: UpdateProductRequest = {};
    if (changes.priceCop !== undefined) body.price_cop = changes.priceCop;
    if (changes.accessDays !== undefined) body.access_days = changes.accessDays;
    if (changes.active !== undefined) body.active = changes.active;
    if (changes.options !== undefined) {
      body.options = changes.options.map((option) => {
        const change: DurationChangeRequest = { months: option.months };
        if (option.priceCop !== undefined) change.price_cop = option.priceCop;
        if (option.active !== undefined) change.active = option.active;
        return change;
      });
    }
    const { data } = await this.http.patch<AdminProductResponse>(
      `/api/v1/admin/products/${encodeURIComponent(id)}`,
      body,
    );
    return toProduct(data);
  }

  async settings(): Promise<StoreSettings> {
    const { data } = await this.http.get<StoreSettingsResponse>("/api/v1/admin/settings");
    return toSettings(data);
  }

  async updateSettings(changes: StoreSettings): Promise<StoreSettings> {
    // Tipos estrictos en la API: el porcentaje va como entero JSON.
    const body: UpdateStoreSettingsRequest = { level_up_discount_pct: changes.levelUpDiscountPct };
    const { data } = await this.http.patch<StoreSettingsResponse>("/api/v1/admin/settings", body);
    return toSettings(data);
  }
}
