import { formatAccessDuration, isValidWhatsapp, normalizeWhatsapp } from "./checkout-form";

describe("normalizeWhatsapp", () => {
  it("deja vacío como null: el WhatsApp es opcional", () => {
    expect(normalizeWhatsapp("")).toBeNull();
    expect(normalizeWhatsapp("   ")).toBeNull();
  });

  it("lleva un celular colombiano a +57 con o sin indicativo y separadores", () => {
    expect(normalizeWhatsapp("300 123 4567")).toBe("+573001234567");
    expect(normalizeWhatsapp("(300) 123-4567")).toBe("+573001234567");
    expect(normalizeWhatsapp("+57 300 123 4567")).toBe("+573001234567");
    expect(normalizeWhatsapp("573001234567")).toBe("+573001234567");
  });

  it("no acepta números de otros países: la API siempre usa el prefijo +57", () => {
    expect(normalizeWhatsapp("+1 (555) 010-9999")).toBeNull();
    expect(normalizeWhatsapp("0057 300 123 4567")).toBeNull();
  });
});

describe("isValidWhatsapp", () => {
  it("acepta vacío y celulares colombianos", () => {
    expect(isValidWhatsapp("")).toBe(true);
    expect(isValidWhatsapp("3001234567")).toBe(true);
    expect(isValidWhatsapp("+57 300 123 4567")).toBe(true);
  });

  it("rechaza fijos, números cortos, de otro país o con letras", () => {
    expect(isValidWhatsapp("601 234 5678")).toBe(false);
    expect(isValidWhatsapp("12345")).toBe(false);
    expect(isValidWhatsapp("+3001234567")).toBe(false);
    expect(isValidWhatsapp("300 abc 4567")).toBe(false);
  });
});

it("muestra la duración del acceso en años o en días", () => {
  expect(formatAccessDuration(365)).toBe("1 año");
  expect(formatAccessDuration(730)).toBe("2 años");
  expect(formatAccessDuration(30)).toBe("30 días");
  expect(formatAccessDuration(1)).toBe("1 día");
});
