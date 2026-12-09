import { AppError } from "@/shared/domain/errors";

import {
  InvalidAccessCodeFormatError,
  looksLikeAccessCode,
  normalizeAccessCode,
} from "./access-code";

it("acepta el código como lo escriba la persona: minúsculas, espacios, guiones o sin prefijo", () => {
  for (const raw of [
    "NXF-7KQ4-P9DM",
    "nxf-7kq4-p9dm",
    "nxf 7kq4-p9dm",
    "  NXF 7KQ4 P9DM  ",
    "NXF7KQ4P9DM",
    "7kq4p9dm",
    "7KQ4-P9DM",
    "n-x-f-7-k-q-4-p-9-d-m",
    "NXF\u20137KQ4\u2013P9DM", // pegado de un chat, con rayas
    "NXF\u20117KQ4\u2011P9DM", // guion de no separación
    "\u200BNXF-7KQ4-P9DM\u200B", // espacio de ancho cero
    "NXF\u00A07KQ4\u00A0P9DM", // espacio de no separación
  ]) {
    expect(normalizeAccessCode(raw)).toBe("NXF-7KQ4-P9DM");
  }
});

it("no confunde un cuerpo que empieza por NXF con el prefijo", () => {
  expect(normalizeAccessCode("NXFA2345")).toBe("NXF-NXFA-2345");
  expect(normalizeAccessCode("NXF-NXFA-2345")).toBe("NXF-NXFA-2345");
});

it("rechaza lo que no puede ser un código, sin llamar a la API", () => {
  for (const raw of [
    "",
    "hola",
    "NXF-7KQ4-P9D", // le falta un carácter
    "NXF-7KQ4-P9DMX", // le sobra uno
    "NXF-0KQ4-P9DM", // 0, O, 1, I, L y U no están en el alfabeto
    "NXF-OKQ4-P9DM",
    "NXF-1KQ4-P9DM",
    "NXF-IKQ4-P9DM",
    "NXF-LKQ4-P9DM",
    "NXF-UKQ4-P9DM",
    "NXF_7KQ4_P9DM",
    "ABC-7KQ4-P9DM",
  ]) {
    expect(() => normalizeAccessCode(raw)).toThrow(InvalidAccessCodeFormatError);
  }
});

it("el error de formato es un AppError con su propio código para error-messages", () => {
  const error = (() => {
    try {
      normalizeAccessCode("hola");
    } catch (caught) {
      return caught;
    }
  })();

  expect(error).toBeInstanceOf(AppError);
  expect(error).toMatchObject({ code: "INVALID_CODE_FORMAT" });
});

describe("looksLikeAccessCode", () => {
  it("reconoce un código con o sin prefijo, guiones o espacios", () => {
    expect(looksLikeAccessCode("NXF-7KQ4-P9DM")).toBe(true);
    expect(looksLikeAccessCode("7kq4 p9dm")).toBe(true);
  });

  it("lo encuentra con puntuación alrededor o entre otras palabras", () => {
    expect(looksLikeAccessCode("NXF-7KQ4-P9DM.")).toBe(true);
    expect(looksLikeAccessCode("«7KQ4-P9DM»")).toBe(true);
    expect(looksLikeAccessCode("Laura NXF-7KQ4-P9DM")).toBe(true);
    expect(looksLikeAccessCode("7kq4p9dm")).toBe(true);
  });

  it("no confunde un nombre, un correo ni una referencia de orden", () => {
    expect(looksLikeAccessCode("laura")).toBe(false);
    expect(looksLikeAccessCode("Fernanda")).toBe(false);
    expect(looksLikeAccessCode("carmenza")).toBe(false);
    expect(looksLikeAccessCode("laura@correo.com")).toBe(false);
    expect(looksLikeAccessCode("NXF-ABC123")).toBe(false);
  });
});
