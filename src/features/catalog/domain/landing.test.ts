import type { PlanSummary } from "./catalog";
import { levelFacts, singlePlanPrice, videoCount, videosLabel } from "./landing";

function plan(slug: string, priceCop: number | null): PlanSummary {
  return {
    slug,
    sport: "BOX",
    name: slug,
    tagline: "",
    imageUrl: null,
    levels: ["basic"],
    product:
      priceCop === null
        ? null
        : { slug: `plan-${slug}`, priceCop, options: [{ months: 12, accessDays: 365, priceCop }] },
  };
}

it("cuenta los videos de todas las categorías del temario", () => {
  const video = (id: string) => ({ id, title: id });
  expect(
    videoCount({
      syllabus: [
        { category: { code: "A", name: "Golpes" }, videos: [video("1"), video("2")] },
        { category: { code: "B", name: "Defensa" }, videos: [video("3")] },
      ],
    }),
  ).toBe(3);
  expect(videoCount({ syllabus: [] })).toBe(0);
});

it("nombra los videos en singular y plural", () => {
  expect(videosLabel(1)).toBe("1 video de técnica");
  expect(videosLabel(7)).toBe("7 videos de técnica");
});

describe("singlePlanPrice", () => {
  it("da el precio común si todos cuestan lo mismo", () => {
    expect(singlePlanPrice([plan("a", 160000), plan("b", 160000)])).toEqual({
      priceCop: 160000,
      varies: false,
    });
  });

  it("da el menor y avisa que varía si hay precios distintos", () => {
    expect(singlePlanPrice([plan("a", 180000), plan("b", 150000)])).toEqual({
      priceCop: 150000,
      varies: true,
    });
  });

  it("ignora los planes sin producto y da null si ninguno se vende", () => {
    expect(singlePlanPrice([plan("a", null), plan("b", 90000)])).toEqual({
      priceCop: 90000,
      varies: false,
    });
    expect(singlePlanPrice([plan("a", null)])).toBeNull();
    expect(singlePlanPrice([])).toBeNull();
  });
});

it("arma la lista de chequeo de un nivel, con singulares", () => {
  expect(
    levelFacts({ level: "basic", weeks: 4, daysPerWeek: 3, minutesPerSession: 50, outcome: "" }),
  ).toEqual(["Rutina escrita de 4 semanas", "3 sesiones por semana", "50 min por sesión"]);
  expect(
    levelFacts({ level: "basic", weeks: 1, daysPerWeek: 1, minutesPerSession: 30, outcome: "" }),
  ).toEqual(["Rutina escrita de 1 semana", "1 sesión por semana", "30 min por sesión"]);
});

it("con varias duraciones a la venta, el precio de un deporte es «Desde» la más barata", () => {
  const boxeo = plan("boxeo", 160000);
  const withMonths: PlanSummary = {
    ...boxeo,
    product: {
      slug: "plan-boxeo",
      priceCop: 160000,
      options: [
        { months: 1, accessDays: 30, priceCop: 25000 },
        { months: 12, accessDays: 365, priceCop: 160000 },
      ],
    },
  };
  expect(singlePlanPrice([withMonths, plan("running", 160000)])).toEqual({
    priceCop: 25000,
    varies: true,
  });
});
