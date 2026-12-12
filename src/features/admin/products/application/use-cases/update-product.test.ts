import { FakeProductsRepository, sampleProducts } from "@/test/fakes/fake-products-repository";

import { InvalidProductError, toProductDraft } from "../../domain/product";

import { updateProduct } from "./update-product";

const boxeo = sampleProducts[0]!;
// Sin duraciones: se editan el precio y los días.
const direct = sampleProducts.find((product) => product.type === "direct_access")!;

it("manda solo lo que cambió y devuelve el producto guardado", async () => {
  const repo = new FakeProductsRepository();

  const saved = await updateProduct(repo, direct, { ...toProductDraft(direct), price: "180.000" });

  expect(repo.callsTo("update")).toEqual([[direct.id, { priceCop: 180_000 }]]);
  expect(saved.priceCop).toBe(180_000);
});

it("sin cambios no llama a la API", async () => {
  const repo = new FakeProductsRepository();

  await expect(updateProduct(repo, boxeo, toProductDraft(boxeo))).resolves.toBe(boxeo);
  expect(repo.callsTo("update")).toEqual([]);
});

it("con problemas falla con InvalidProductError y no llama a la API", async () => {
  const repo = new FakeProductsRepository();

  const error = await updateProduct(repo, direct, { ...toProductDraft(direct), accessDays: "0" })
    .then(() => null)
    .catch((caught: unknown) => caught);

  expect(error).toBeInstanceOf(InvalidProductError);
  expect((error as InvalidProductError).issues).toEqual({ accessDays: expect.any(String) });
  expect(repo.callsTo("update")).toEqual([]);
});

it("con duraciones manda solo las que cambian", async () => {
  const repo = new FakeProductsRepository();
  const draft = toProductDraft(boxeo);

  const saved = await updateProduct(repo, boxeo, {
    ...draft,
    durations: draft.durations.map((d) => (d.months === 3 ? { ...d, active: true } : d)),
  });

  expect(repo.callsTo("update")).toEqual([[boxeo.id, { options: [{ months: 3, active: true }] }]]);
  expect(saved.options.find((option) => option.months === 3)?.active).toBe(true);
});
