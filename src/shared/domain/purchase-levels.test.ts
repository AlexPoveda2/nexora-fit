import {
  isPurchaseLevel,
  levelParam,
  parseLevelParam,
  purchaseLevelLabel,
} from "./purchase-levels";

describe("parseLevelParam", () => {
  it("traduce el parámetro en español al valor de la API", () => {
    expect(parseLevelParam("basico")).toBe("basic");
    expect(parseLevelParam("intermedio")).toBe("intermediate");
  });

  it("acepta tilde y mayúsculas", () => {
    expect(parseLevelParam("Básico")).toBe("basic");
    expect(parseLevelParam("INTERMEDIO")).toBe("intermediate");
  });

  it.each([undefined, null, "", "basic", "avanzado", "custom"])("ignora %p", (raw) => {
    expect(parseLevelParam(raw)).toBeNull();
  });

  it("toma el primero si el parámetro viene repetido", () => {
    expect(parseLevelParam(["intermedio", "basico"])).toBe("intermediate");
  });
});

describe("niveles de compra", () => {
  it("nombre y parámetro de cada nivel", () => {
    expect(purchaseLevelLabel("basic")).toBe("Básico");
    expect(purchaseLevelLabel("intermediate")).toBe("Intermedio");
    expect(levelParam("basic")).toBe("basico");
    expect(levelParam("intermediate")).toBe("intermedio");
  });

  it("reconoce solo basic e intermediate", () => {
    expect(isPurchaseLevel("basic")).toBe(true);
    expect(isPurchaseLevel("custom")).toBe(false);
    expect(isPurchaseLevel(null)).toBe(false);
  });
});
