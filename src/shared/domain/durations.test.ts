import { checkoutHref, formatMonths, monthsForDays, parseMonthsParam } from "./durations";

describe("formatMonths", () => {
  it.each([
    [1, "1 mes"],
    [3, "3 meses"],
    [6, "6 meses"],
    [12, "1 año"],
    [24, "2 años"],
  ])("%i → %s", (months, text) => {
    expect(formatMonths(months)).toBe(text);
  });
});

describe("parseMonthsParam", () => {
  it.each([
    ["1", 1],
    ["3", 3],
    ["6", 6],
    ["12", 12],
  ])("acepta %s", (raw, months) => {
    expect(parseMonthsParam(raw)).toBe(months);
  });

  it.each([undefined, null, "", "2", "0", "012", "12a", "-1", "1.5", "120"])("ignora %p", (raw) => {
    expect(parseMonthsParam(raw)).toBeNull();
  });

  it("toma el primero si el parámetro viene repetido", () => {
    expect(parseMonthsParam(["3", "12"])).toBe(3);
  });
});

describe("checkoutHref", () => {
  it("lleva la duración si se sabe", () => {
    expect(checkoutHref("plan-boxeo", 3)).toBe("/checkout/plan-boxeo?meses=3");
  });

  it("sin duración, el checkout usa la de por defecto", () => {
    expect(checkoutHref("plan-boxeo")).toBe("/checkout/plan-boxeo");
    expect(checkoutHref("plan-boxeo", null)).toBe("/checkout/plan-boxeo");
  });
});

describe("monthsForDays", () => {
  it("reconoce los días fijos de cada duración", () => {
    expect([30, 90, 180, 365].map(monthsForDays)).toEqual([1, 3, 6, 12]);
  });

  it("otros días no son una duración", () => {
    expect(monthsForDays(31)).toBeNull();
    expect(monthsForDays(null)).toBeNull();
  });
});
