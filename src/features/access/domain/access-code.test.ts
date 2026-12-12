import { AppError } from "@/shared/domain/errors";

import {
  InvalidAccessCodeFormatError,
  looksLikeAccessCode,
  mightBeAccessCode,
  normalizeAccessCode,
  OrderReferenceNotCodeError,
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

it("reconoce la referencia de una orden como se escriba y no la toma por un código", () => {
  for (const raw of ["NXF-8F3K2M", "nxf-8f3k2m", "NXF8F3K2M", " NXF 8F3K2M ", "NXF–8F3K2M"]) {
    expect(() => normalizeAccessCode(raw)).toThrow(OrderReferenceNotCodeError);
  }
  expect(() => normalizeAccessCode("NXF-8F3K2M")).toThrow(
    expect.objectContaining({ code: "ORDER_REFERENCE_NOT_CODE" }),
  );
});

it("sin el prefijo, con otro largo o con un carácter fuera del alfabeto no es una referencia, sino un error de formato", () => {
  for (const raw of ["8F3K2M", "NXF-8F3K", "NXF-8F3K2MX", "NXF-8F3K0M"]) {
    expect(() => normalizeAccessCode(raw)).toThrow(InvalidAccessCodeFormatError);
  }
});

it("un código al que le faltan 2 caracteres no se toma por una referencia", () => {
  for (const raw of ["NXF-7KQ4-P9", "nxf 7kq4 p9", "NXF 7KQ4-P9"]) {
    expect(() => normalizeAccessCode(raw)).toThrow(InvalidAccessCodeFormatError);
    expect(() => normalizeAccessCode(raw)).not.toThrow(OrderReferenceNotCodeError);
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

describe("mightBeAccessCode", () => {
  it("reconoce el código completo, como lo reconoce looksLikeAccessCode", () => {
    expect(mightBeAccessCode("NXF-7KQ4-P9DM")).toBe(true);
    expect(mightBeAccessCode("7KQ4-P9DM")).toBe(true);
    expect(mightBeAccessCode("Laura NXF-7KQ4-P9DM.")).toBe(true);
  });

  it("reconoce un código a medias, con o sin prefijo", () => {
    expect(mightBeAccessCode("NXF")).toBe(true);
    expect(mightBeAccessCode("NXF-")).toBe(true);
    expect(mightBeAccessCode("NXF-7K")).toBe(true);
    expect(mightBeAccessCode("NXF-7KQ4-P9")).toBe(true);
    expect(mightBeAccessCode("7KQ4-P9")).toBe(true);
    expect(mightBeAccessCode("7KQ4")).toBe(true);
    expect(mightBeAccessCode("KQ4")).toBe(true);
    // El primer grupo, solo letras, con la pausa natural antes o después del guion.
    expect(mightBeAccessCode("PDMK")).toBe(true);
    expect(mightBeAccessCode("PDMK-")).toBe(true);
    // Por eso una palabra de 4 letras del alfabeto tampoco va a la URL.
    expect(mightBeAccessCode("Sara")).toBe(true);
    expect(mightBeAccessCode("PDMK-7")).toBe(true);
  });

  it("no distingue mayúsculas", () => {
    expect(mightBeAccessCode("nxf-7kq4-p9")).toBe(true);
    expect(mightBeAccessCode("Nxf7kq4")).toBe(true);
    expect(mightBeAccessCode("7kq4-p9")).toBe(true);
  });

  it("reconoce el código con espacios, también entre otras palabras", () => {
    expect(mightBeAccessCode(" NXF 7KQ4 P9 ")).toBe(true);
    expect(mightBeAccessCode("nxf 7kq4")).toBe(true);
    expect(mightBeAccessCode("7kq4 p9")).toBe(true);
    expect(mightBeAccessCode("Laura 7kq4 p9")).toBe(true);
    expect(mightBeAccessCode("7KQ4\u00a0P9")).toBe(true);
  });

  it("reconoce el código con un carácter de más o texto pegado delante", () => {
    expect(mightBeAccessCode("NXF-7KQ4-P9DM2")).toBe(true);
    expect(mightBeAccessCode("Código:NXF-7KQ4-P9DM")).toBe(true);
  });

  it("cuenta las referencias de las órdenes, que empiezan igual", () => {
    expect(mightBeAccessCode("NXF-8F3K2M")).toBe(true);
  });

  it("no confunde un nombre de una palabra, un correo ni un texto largo", () => {
    expect(mightBeAccessCode("")).toBe(false);
    expect(mightBeAccessCode("Fernanda")).toBe(false);
    expect(mightBeAccessCode("Ana")).toBe(false);
    expect(mightBeAccessCode("Laura Gómez")).toBe(false);
    expect(mightBeAccessCode("laura@correo.com")).toBe(false);
    expect(mightBeAccessCode("pedro7@correo.com")).toBe(false);
    expect(mightBeAccessCode("Pedro Ruiz")).toBe(false);
    expect(mightBeAccessCode("Ana Paz")).toBe(false);
    expect(mightBeAccessCode("Eva Paz")).toBe(false);
    expect(mightBeAccessCode("Ana-Paz")).toBe(false);
    expect(mightBeAccessCode("nxf.coach@gmail.com")).toBe(false);
    expect(mightBeAccessCode("Ana.")).toBe(false);
  });
});
