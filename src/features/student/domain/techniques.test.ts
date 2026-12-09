import { durationLabel, hasNoTechniques } from "./techniques";

describe("durationLabel", () => {
  it("minutos y segundos, con horas si pasa de una", () => {
    expect(durationLabel(95)).toBe("1:35");
    expect(durationLabel(5)).toBe("0:05");
    expect(durationLabel(3725)).toBe("1:02:05");
    expect(durationLabel(94.6)).toBe("1:35");
  });

  it("sin duración o inválida, null", () => {
    expect(durationLabel(null)).toBeNull();
    expect(durationLabel(-1)).toBeNull();
    expect(durationLabel(Number.NaN)).toBeNull();
  });
});

it("hasNoTechniques: vacío o categorías sin videos", () => {
  expect(hasNoTechniques([])).toBe(true);
  expect(hasNoTechniques([{ code: "GOL", name: "Golpes", videos: [] }])).toBe(true);
  expect(
    hasNoTechniques([
      {
        code: "GOL",
        name: "Golpes",
        videos: [{ id: "BOX-GOL-001", title: "Golpe recto", posterUrl: null, durationS: null }],
      },
    ]),
  ).toBe(false);
});
