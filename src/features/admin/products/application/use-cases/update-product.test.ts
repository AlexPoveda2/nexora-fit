import { FakeProductsRepository, sampleProducts } from "@/test/fakes/fake-products-repository";

import { InvalidProductError, toProductDraft } from "../../domain/product";

import { updateProduct } from "./update-product";

const boxeo = sampleProducts[0]!;

it("manda solo lo que cambió y devuelve el producto guardado", async () => {
  const repo = new FakeProductsRepository();

  const saved = await updateProduct(repo, boxeo, { ...toProductDraft(boxeo), price: "180.000" });

  expect(repo.callsTo("update")).toEqual([[boxeo.id, { priceCop: 180_000 }]]);
  expect(saved.priceCop).toBe(180_000);
});

it("sin cambios no llama a la API", async () => {
  const repo = new FakeProductsRepository();

  await expect(updateProduct(repo, boxeo, toProductDraft(boxeo))).resolves.toBe(boxeo);
  expect(repo.callsTo("update")).toEqual([]);
});

it("con problemas falla con InvalidProductError y no llama a la API", async () => {
  const repo = new FakeProductsRepository();

  const error = await updateProduct(repo, boxeo, { ...toProductDraft(boxeo), accessDays: "0" })
    .then(() => null)
    .catch((caught: unknown) => caught);

  expect(error).toBeInstanceOf(InvalidProductError);
  expect((error as InvalidProductError).issues).toEqual({ accessDays: expect.any(String) });
  expect(repo.callsTo("update")).toEqual([]);
});
