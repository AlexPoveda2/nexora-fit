import { checkNewCategory, isCategoryCode, isCategoryPosition } from "./category";

describe("categorías de video", () => {
  it("el código son 3 letras", () => {
    expect(isCategoryCode(" gol ")).toBe(true);
    expect(isCategoryCode("GO")).toBe(false);
    expect(isCategoryCode("GO1")).toBe(false);
    expect(isCategoryCode("GOLP")).toBe(false);
  });

  it("la posición es un entero de 0 a 10000", () => {
    expect(isCategoryPosition(0)).toBe(true);
    expect(isCategoryPosition(10_000)).toBe(true);
    expect(isCategoryPosition(-1)).toBe(false);
    expect(isCategoryPosition(1.5)).toBe(false);
  });

  it("normaliza la categoría nueva o falla con INVALID_CATEGORY", () => {
    expect(checkNewCategory({ code: "def", name: " Defensa ", position: 3 })).toEqual({
      code: "DEF",
      name: "Defensa",
      position: 3,
    });
    expect(() => checkNewCategory({ code: "DEF", name: "  ", position: null })).toThrow(
      expect.objectContaining({ code: "INVALID_CATEGORY" }),
    );
    expect(() => checkNewCategory({ code: "DEF", name: "x".repeat(81), position: null })).toThrow();
  });
});
