import { sampleBuyer } from "@/test/fakes/fake-direct-access-repository";

import { accessText, looksLikePublicId, pageCount, searchText, sportLabel } from "./direct-access";

it("looksLikePublicId distingue un ID de un nombre o un correo", () => {
  expect(looksLikePublicId("FRLAU2")).toBe(true);
  expect(looksLikePublicId("frlau2")).toBe(true);
  expect(looksLikePublicId("Laura Gómez")).toBe(false);
  expect(looksLikePublicId("laura@correo.com")).toBe(false);
});

describe("searchText", () => {
  it("quita espacios y el «#» con que a veces se pega el ID", () => {
    expect(searchText("  FRLAU2 ")).toBe("FRLAU2");
    expect(searchText("#FRLAU2")).toBe("FRLAU2");
    expect(searchText("# frlau2")).toBe("frlau2");
    expect(searchText("laura@correo.com")).toBe("laura@correo.com");
  });

  it("corta en el tope del buscador", () => {
    expect(searchText("a".repeat(200))).toHaveLength(120);
  });
});

describe("accessText", () => {
  it("dice los días que quedan o cuándo venció", () => {
    expect(accessText(sampleBuyer({ daysLeft: 12 }), "x")).toBe("Quedan 12 días");
    expect(accessText(sampleBuyer({ daysLeft: 1 }), "x")).toBe("Queda 1 día");
    expect(accessText(sampleBuyer({ daysLeft: 0 }), "x")).toBe("Queda 1 día");
    expect(accessText(sampleBuyer({ active: false, daysLeft: 0 }), "3/12/2026")).toBe(
      "Venció el 3/12/2026",
    );
  });
});

it("sportLabel nombra los deportes y deja tal cual un código desconocido", () => {
  expect(sportLabel("CAL")).toBe("Calistenia");
  expect(sportLabel("XYZ")).toBe("XYZ");
});

it("pageCount nunca baja de 1", () => {
  expect(pageCount(0, 20)).toBe(1);
  expect(pageCount(41, 20)).toBe(3);
});
