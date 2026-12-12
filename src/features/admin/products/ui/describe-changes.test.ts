import { formatCop } from "@/shared/lib/format-cop";

import { MAX_PRICE_COP, MIN_PRICE_COP, PRICE_RANGE_MESSAGE, type Product } from "../domain/product";

import { describeChanges } from "./describe-changes";

// Sin duraciones (acceso directo): se editan el precio y los días.
const product: Product = {
  id: "p1",
  slug: "acceso-directo",
  name: "Acceso directo",
  type: "direct_access",
  priceCop: 160_000,
  accessDays: 365,
  active: true,
  options: [],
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

it("describe los cambios de las duraciones", () => {
  const plan: Product = {
    ...product,
    type: "plan",
    options: [
      { months: 1, accessDays: 30, priceCop: 13_000, active: false },
      { months: 12, accessDays: 365, priceCop: 160_000, active: true },
    ],
  };
  expect(
    describeChanges(
      {
        options: [
          { months: 1, priceCop: 25_000, active: true },
          { months: 12, active: false },
        ],
      },
      plan,
    ).map(plain),
  ).toEqual([
    "1 mes: $ 13.000 → $ 25.000",
    "1 mes: se pone a la venta.",
    "1 año: deja de venderse.",
  ]);
});
