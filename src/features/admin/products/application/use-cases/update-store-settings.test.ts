import { FakeProductsRepository } from "@/test/fakes/fake-products-repository";

import { InvalidStoreSettingsError } from "../../domain/store-settings";

import { updateStoreSettings } from "./update-store-settings";

const current = { levelUpDiscountPct: 20 };

it("manda el porcentaje como entero y devuelve lo guardado", async () => {
  const repo = new FakeProductsRepository();

  const saved = await updateStoreSettings(repo, current, " 35 ");

  expect(repo.callsTo("updateSettings")).toEqual([[{ levelUpDiscountPct: 35 }]]);
  expect(saved).toEqual({ levelUpDiscountPct: 35 });
});

it("0 apaga el descuento", async () => {
  const repo = new FakeProductsRepository();

  expect(await updateStoreSettings(repo, current, "0")).toEqual({ levelUpDiscountPct: 0 });
});

it("fuera de 0 a 90 no llega a la API", async () => {
  const repo = new FakeProductsRepository();

  await expect(updateStoreSettings(repo, current, "95")).rejects.toBeInstanceOf(
    InvalidStoreSettingsError,
  );
  expect(repo.callsTo("updateSettings")).toEqual([]);
});

it("sin cambios no llama a la API", async () => {
  const repo = new FakeProductsRepository();

  expect(await updateStoreSettings(repo, current, "20")).toBe(current);
  expect(repo.callsTo("updateSettings")).toEqual([]);
});
