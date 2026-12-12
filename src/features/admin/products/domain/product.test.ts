import { AppError } from "@/shared/domain/errors";

import {
  DAYS_RANGE_MESSAGE,
  formatAccessDays,
  formatProductDuration,
  hasChanges,
  parsePrice,
  PRICE_RANGE_MESSAGE,
  productChanges,
  NO_DURATION_ON_SALE,
  productFieldIssue,
  toProductDraft,
  validateProduct,
  type Product,
} from "./product";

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
const draft = toProductDraft(product);

it.each([
  ["180000", 180_000],
  ["180.000", 180_000],
  ["$ 180.000", 180_000],
  [" 1.500 ", 1_500],
  ["20.000.000", 20_000_000],
])("parsePrice(%p) = %p", (text, expected) => {
  expect(parsePrice(text)).toBe(expected);
});

it.each(["180.000,50", "180,000", "18.00", "-5", "abc", "1e5", ""])(
  "parsePrice(%p) no es un precio",
  (text) => {
    expect(parsePrice(text)).toBeNull();
  },
);

it("validateProduct acepta los topes y rechaza lo que la API rechazaría", () => {
  expect(validateProduct({ ...draft, price: "1.500", accessDays: "1" })).toEqual({});
  expect(validateProduct({ ...draft, price: "20.000.000", accessDays: "3650" })).toEqual({});
  expect(validateProduct({ ...draft, price: "1.499", accessDays: "3651" })).toEqual({
    price: PRICE_RANGE_MESSAGE,
    accessDays: DAYS_RANGE_MESSAGE,
  });
  expect(validateProduct({ ...draft, price: "20.000.001", accessDays: "0" })).toEqual({
    price: PRICE_RANGE_MESSAGE,
    accessDays: DAYS_RANGE_MESSAGE,
  });
  expect(validateProduct({ ...draft, price: " ", accessDays: "" })).toEqual({
    price: "Escribe el precio.",
    accessDays: "Escribe la duración en días.",
  });
  expect(validateProduct({ ...draft, price: "160.000,00", accessDays: "30,5" })).toEqual({
    price: "En pesos enteros, sin centavos: 180.000.",
    accessDays: DAYS_RANGE_MESSAGE,
  });
});

it("productChanges trae solo lo que cambió, con números y booleanos", () => {
  expect(productChanges(draft, product)).toEqual({});
  expect(hasChanges(productChanges({ ...draft, price: "$ 160.000" }, product))).toBe(false);
  expect(
    productChanges({ ...draft, price: "180.000", accessDays: " 30 ", active: false }, product),
  ).toEqual({
    priceCop: 180_000,
    accessDays: 30,
    active: false,
  });
});

it("formatAccessDays", () => {
  expect(formatAccessDays(1)).toBe("1 día");
  expect(formatAccessDays(365)).toBe("365 días");
  expect(formatAccessDays(3650)).toBe("3.650 días");
});

it("productFieldIssue lleva el INVALID_PRODUCT de la API a su campo", () => {
  const invalid = (field: string) => new AppError("INVALID_PRODUCT", 422, undefined, { field });
  expect(productFieldIssue(invalid("price_cop"))).toEqual({ price: PRICE_RANGE_MESSAGE });
  expect(productFieldIssue(invalid("access_days"))).toEqual({ accessDays: DAYS_RANGE_MESSAGE });
  expect(productFieldIssue(invalid("otro"))).toBeNull();
  expect(productFieldIssue(new AppError("NOT_FOUND", 404))).toBeNull();
  expect(productFieldIssue(new Error("x"))).toBeNull();
});

describe("con duraciones (plan o pack, politicas.md DUR-1, DUR-6)", () => {
  const plan: Product = {
    ...product,
    id: "p2",
    slug: "plan-boxeo",
    name: "Plan Boxeo",
    type: "plan",
    options: [
      { months: 1, accessDays: 30, priceCop: 13_000, active: false },
      { months: 3, accessDays: 90, priceCop: 40_000, active: false },
      { months: 6, accessDays: 180, priceCop: 80_000, active: false },
      { months: 12, accessDays: 365, priceCop: 160_000, active: true },
    ],
  };
  const planDraft = toProductDraft(plan);
  const withDuration = (months: number, change: object) => ({
    ...planDraft,
    durations: planDraft.durations.map((d) => (d.months === months ? { ...d, ...change } : d)),
  });

  it("valida el precio de cada duración y que quede al menos una a la venta", () => {
    expect(validateProduct(planDraft)).toEqual({});
    expect(validateProduct(withDuration(1, { price: "1.000" }))).toEqual({
      "price-1": PRICE_RANGE_MESSAGE,
    });
    expect(validateProduct(withDuration(12, { active: false }))).toEqual({
      durations: NO_DURATION_ON_SALE,
    });
  });

  it("manda solo las duraciones que cambian, nunca el precio ni los días sueltos", () => {
    expect(productChanges(planDraft, plan)).toEqual({});
    const draft2 = {
      ...withDuration(1, { price: "25.000", active: true }),
      price: "1",
      accessDays: "2",
    };
    expect(productChanges(draft2, plan)).toEqual({
      options: [{ months: 1, priceCop: 25_000, active: true }],
    });
    expect(productChanges(withDuration(12, { active: false }), plan)).toEqual({
      options: [{ months: 12, active: false }],
    });
  });

  it("muestra las duraciones a la venta", () => {
    expect(formatProductDuration(plan)).toBe("1 año");
    expect(formatProductDuration(product)).toBe("365 días");
  });

  it("un INVALID_PRODUCT de la API va sobre la lista de duraciones", () => {
    const invalid = (field: string) => new AppError("INVALID_PRODUCT", 422, undefined, { field });
    expect(productFieldIssue(invalid("price_cop"), plan)).toEqual({
      durations: PRICE_RANGE_MESSAGE,
    });
    expect(productFieldIssue(invalid("active"), plan)).toEqual({ durations: NO_DURATION_ON_SALE });
  });
});
