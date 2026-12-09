import { formatCop } from "@/shared/lib/format-cop";

import { MAX_PRICE_COP, MIN_PRICE_COP, PRICE_RANGE_MESSAGE, type Product } from "../domain/product";

import { describeChanges } from "./describe-changes";

const product: Product = {
  id: "p1",
  slug: "plan-boxeo",
  name: "Plan Boxeo",
  type: "plan",
  priceCop: 160_000,
  accessDays: 365,
  active: true,
};
// Intl separa "$" y la cifra con un espacio duro.
const plain = (text: string) => text.replace(/ /g, " ");

it("describe cada cambio en una línea", () => {
  expect(
    describeChanges({ priceCop: 180_000, accessDays: 30, active: false }, product).map(plain),
  ).toEqual([
    "Precio: $ 160.000 → $ 180.000",
    "Duración: 365 días → 30 días",
    "Se desactiva: deja de venderse en la tienda.",
  ]);
  expect(describeChanges({ active: true }, { ...product, active: false })).toEqual([
    "Se activa: vuelve a venderse en la tienda.",
  ]);
});

it("el mensaje del tope de precio coincide con MIN/MAX formateados", () => {
  expect(PRICE_RANGE_MESSAGE).toBe(
    plain(`El precio va de ${formatCop(MIN_PRICE_COP)} a ${formatCop(MAX_PRICE_COP)}.`),
  );
});
