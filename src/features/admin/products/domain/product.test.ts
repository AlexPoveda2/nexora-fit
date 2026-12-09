import { AppError } from "@/shared/domain/errors";

import {
  DAYS_RANGE_MESSAGE,
  formatAccessDays,
  hasChanges,
  parsePrice,
  PRICE_RANGE_MESSAGE,
  productChanges,
  productFieldIssue,
  toProductDraft,
  validateProduct,
  type Product,
} from "./product";

const product: Product = {
  id: "p1",
  slug: "plan-boxeo",
  name: "Plan Boxeo",
  type: "plan",
  priceCop: 160_000,
  accessDays: 365,
  active: true,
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
  expect(productChanges({ price: "180.000", accessDays: " 30 ", active: false }, product)).toEqual({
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
