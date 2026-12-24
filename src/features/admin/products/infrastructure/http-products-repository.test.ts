import type { AxiosInstance } from "axios";

import { HttpProductsRepository } from "./http-products-repository";

// Prueba de contrato (guía front §11.2): respuestas reales de la API local de develop.
const boxeoResponse = {
  id: "52bf697b-c12e-4284-a631-881fa3a088a2",
  slug: "plan-boxeo",
  name: "Plan Boxeo",
  type: "plan",
  price_cop: 160000,
  access_days: 365,
  active: true,
  options: [
    { months: 1, access_days: 30, price_cop: 13333, active: false },
    { months: 3, access_days: 90, price_cop: 40000, active: false },
    { months: 6, access_days: 180, price_cop: 80000, active: false },
    { months: 12, access_days: 365, price_cop: 160000, active: true },
  ],
};
const directResponse = {
  id: "896c2377-782e-4c3d-9b52-0392b85a457c",
  slug: "acceso-directo",
  name: "Acceso directo",
  type: "direct_access",
  price_cop: 80000,
  access_days: 30,
  active: true,
  options: [],
};

it("list pide GET /admin/products y mapea a camelCase", async () => {
  const get = jest.fn().mockResolvedValue({ data: [boxeoResponse, directResponse] });
  const repo = new HttpProductsRepository({ get } as unknown as AxiosInstance);

  const products = await repo.list();

  expect(get).toHaveBeenCalledWith("/api/v1/admin/products");
  expect(products).toEqual([
    {
      id: boxeoResponse.id,
      slug: "plan-boxeo",
      name: "Plan Boxeo",
      type: "plan",
      priceCop: 160_000,
      accessDays: 365,
      active: true,
      options: [
        { months: 1, accessDays: 30, priceCop: 13_333, active: false },
        { months: 3, accessDays: 90, priceCop: 40_000, active: false },
        { months: 6, accessDays: 180, priceCop: 80_000, active: false },
        { months: 12, accessDays: 365, priceCop: 160_000, active: true },
      ],
    },
    {
      id: directResponse.id,
      slug: "acceso-directo",
      name: "Acceso directo",
      type: "direct_access",
      priceCop: 80_000,
      accessDays: 30,
      active: true,
      options: [],
    },
  ]);
});

it("update manda PATCH solo con los campos que cambian, en snake_case", async () => {
  const patch = jest
    .fn()
    .mockResolvedValue({ data: { ...boxeoResponse, price_cop: 180000, active: false } });
  const repo = new HttpProductsRepository({ patch } as unknown as AxiosInstance);

  const saved = await repo.update(boxeoResponse.id, { priceCop: 180_000, active: false });

  expect(patch).toHaveBeenCalledWith(`/api/v1/admin/products/${boxeoResponse.id}`, {
    price_cop: 180000,
    active: false,
  });
  expect(saved).toMatchObject({ priceCop: 180_000, accessDays: 365, active: false });
});

it("update con solo la duración no manda precio ni estado", async () => {
  const patch = jest.fn().mockResolvedValue({ data: { ...directResponse, access_days: 60 } });
  const repo = new HttpProductsRepository({ patch } as unknown as AxiosInstance);

  await repo.update(directResponse.id, { accessDays: 60 });

  expect(patch).toHaveBeenCalledWith(`/api/v1/admin/products/${directResponse.id}`, {
    access_days: 60,
  });
});

it("update manda las duraciones con solo lo que cambia de cada una", async () => {
  const patch = jest.fn().mockResolvedValue({ data: boxeoResponse });
  const repo = new HttpProductsRepository({ patch } as unknown as AxiosInstance);

  await repo.update(boxeoResponse.id, {
    options: [
      { months: 1, priceCop: 25_000, active: true },
      { months: 12, active: false },
    ],
  });

  expect(patch).toHaveBeenCalledWith(`/api/v1/admin/products/${boxeoResponse.id}`, {
    options: [
      { months: 1, price_cop: 25000, active: true },
      { months: 12, active: false },
    ],
  });
});

it("settings pide GET /admin/settings y mapea a camelCase", async () => {
  const get = jest.fn().mockResolvedValue({ data: { level_up_discount_pct: 20 } });
  const repo = new HttpProductsRepository({ get } as unknown as AxiosInstance);

  expect(await repo.settings()).toEqual({ levelUpDiscountPct: 20 });
  expect(get).toHaveBeenCalledWith("/api/v1/admin/settings");
});

it("updateSettings manda PATCH /admin/settings con el porcentaje entero", async () => {
  const patch = jest.fn().mockResolvedValue({ data: { level_up_discount_pct: 35 } });
  const repo = new HttpProductsRepository({ patch } as unknown as AxiosInstance);

  expect(await repo.updateSettings({ levelUpDiscountPct: 35 })).toEqual({
    levelUpDiscountPct: 35,
  });
  expect(patch).toHaveBeenCalledWith("/api/v1/admin/settings", { level_up_discount_pct: 35 });
});
