import { formatAccessDuration, isValidWhatsapp, normalizeWhatsapp } from "./checkout-form";

describe("normalizeWhatsapp", () => {
  it("deja vacío como null: el WhatsApp es opcional", () => {
    expect(normalizeWhatsapp("")).toBeNull();
    expect(normalizeWhatsapp("   ")).toBeNull();
  });

  it("agrega +57 a un celular colombiano de 10 dígitos", () => {
    expect(normalizeWhatsapp("300 123 4567")).toBe("+573001234567");
    expect(normalizeWhatsapp("(300) 123-4567")).toBe("+573001234567");
  });

  it("respeta un número que ya trae prefijo", () => {
    expect(normalizeWhatsapp("+57 300 123 4567")).toBe("+573001234567");
    expect(normalizeWhatsapp("573001234567")).toBe("+573001234567");
    expect(normalizeWhatsapp("+1 (555) 010-9999")).toBe("+15550109999");
  });
});

describe("isValidWhatsapp", () => {
  it("acepta vacío y números de 8 a 15 dígitos", () => {
    expect(isValidWhatsapp("")).toBe(true);
    expect(isValidWhatsapp("3001234567")).toBe(true);
    expect(isValidWhatsapp("+1 555 010 9999")).toBe(true);
  });

  it("rechaza números muy cortos, muy largos o con letras", () => {
    expect(isValidWhatsapp("12345")).toBe(false);
    expect(isValidWhatsapp("+1234567890123456")).toBe(false);
    expect(isValidWhatsapp("300 abc 4567")).toBe(false);
  });
});

it("muestra la duración del acceso en años o en días", () => {
  expect(formatAccessDuration(365)).toBe("1 año");
  expect(formatAccessDuration(730)).toBe("2 años");
  expect(formatAccessDuration(30)).toBe("30 días");
  expect(formatAccessDuration(1)).toBe("1 día");
});
