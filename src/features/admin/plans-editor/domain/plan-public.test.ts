import { samplePlanTree } from "@/test/fakes/fake-plans-editor-repository";

import {
  dayOptions,
  dropMissing,
  hasChanges,
  isLevelDirty,
  levelIssues,
  publicIssues,
  levelChanges,
  MAX_LIST_ITEM,
  MAX_LIST_ITEMS,
  MAX_PLAN_NAME,
  publicChanges,
  toLevelDraft,
  toList,
  toPublicDraft,
  validateLevel,
  validatePublic,
} from "./plan-public";

const plan = samplePlanTree();
const draft = () => toPublicDraft(plan);

it("toList: una línea por elemento, sin espacios de más ni líneas vacías", () => {
  expect(toList("  Guantes \n\n Vendas\n  ")).toEqual(["Guantes", "Vendas"]);
  expect(toList("")).toEqual([]);
});

it("toPublicDraft deja las listas una por línea y la foto vacía si no hay", () => {
  expect(draft()).toMatchObject({
    audience: "Nunca has boxeado",
    equipment: "Guantes\nVendas",
    imageKey: "",
    sampleVideoId: "BOX-GOL-001",
  });
});

describe("validatePublic", () => {
  it("lo guardado es válido", () => {
    expect(validatePublic(draft())).toEqual({});
  });

  it("el nombre es obligatorio y tiene tope (contando caracteres, no UTF-16)", () => {
    expect(validatePublic({ ...draft(), name: "  " }).name).toBe("Escribe el nombre del plan.");
    expect(validatePublic({ ...draft(), name: "🥊".repeat(MAX_PLAN_NAME) })).toEqual({});
    expect(validatePublic({ ...draft(), name: "x".repeat(MAX_PLAN_NAME + 1) }).name).toBe(
      `Máximo ${MAX_PLAN_NAME} caracteres.`,
    );
  });

  it("las listas: hasta 20 líneas de hasta 120 caracteres", () => {
    const many = Array.from({ length: MAX_LIST_ITEMS + 1 }, (_, i) => `Item ${i}`).join("\n");
    expect(validatePublic({ ...draft(), audience: many }).audience).toBe(
      `Máximo ${MAX_LIST_ITEMS} líneas.`,
    );
    expect(validatePublic({ ...draft(), equipment: "x".repeat(MAX_LIST_ITEM + 1) }).equipment).toBe(
      `Cada línea, máximo ${MAX_LIST_ITEM} caracteres.`,
    );
  });

  it.each(["/plans/boxeo.jpg", "https://cdn.x/boxeo.jpg", "plans/../secreto.jpg", ".oculto"])(
    "la foto es una ruta relativa del bucket: rechaza %s",
    (imageKey) => {
      expect(validatePublic({ ...draft(), imageKey }).imageKey).toMatch(/plans\/boxeo\.jpg/);
    },
  );

  it("acepta una ruta relativa", () => {
    expect(validatePublic({ ...draft(), imageKey: " plans/boxeo-2.jpg " })).toEqual({});
  });
});

describe("publicChanges", () => {
  it("sin cambios, vacío", () => {
    expect(publicChanges(draft(), plan)).toEqual({});
    expect(hasChanges(publicChanges(draft(), plan))).toBe(false);
  });

  it("solo lo que cambió, ya limpio", () => {
    const changes = publicChanges(
      {
        ...draft(),
        name: " Boxeo ",
        tagline: " Nueva frase ",
        equipment: "Guantes\n\nVendas\nCuerda",
        published: false,
        imageKey: " plans/boxeo.jpg ",
      },
      plan,
    );
    expect(changes).toEqual({
      tagline: "Nueva frase",
      equipment: ["Guantes", "Vendas", "Cuerda"],
      published: false,
      imageKey: "plans/boxeo.jpg",
    });
  });

  it("quitar la muestra, el día o la foto manda null", () => {
    const withImage = samplePlanTree({ imageKey: "plans/boxeo.jpg" });
    expect(
      publicChanges(
        { ...toPublicDraft(withImage), sampleVideoId: null, sampleDayId: null, imageKey: " " },
        withImage,
      ),
    ).toEqual({ sampleVideoId: null, sampleDayId: null, imageKey: null });
  });
});

it("dayOptions: todos los días en orden, con dónde están", () => {
  expect(dayOptions(plan)).toEqual([
    {
      id: plan.levels[0]!.weeks[0]!.days[0]!.id,
      label: "Básico · Semana 1 · Día 1: Guardia y recto",
    },
  ]);
});

describe("resumen del nivel", () => {
  const level = plan.levels[0]!;

  it("toLevelDraft y sin cambios", () => {
    expect(toLevelDraft(level)).toEqual({
      weeksCount: "4",
      daysPerWeek: "3",
      minutesPerSession: "50",
      outcome: "Dominas los fundamentos.",
    });
    expect(levelChanges(toLevelDraft(level), level)).toEqual({});
  });

  it.each([
    ["weeksCount", "53", "Un número entero de 0 a 52."],
    ["daysPerWeek", "8", "Un número entero de 0 a 7."],
    ["minutesPerSession", "4.5", "Un número entero de 0 a 600."],
    ["minutesPerSession", "-1", "Un número entero de 0 a 600."],
    ["weeksCount", " ", "Escribe un número."],
  ] as const)("valida %s = %j", (field, value, message) => {
    expect(validateLevel({ ...toLevelDraft(level), [field]: value })[field]).toBe(message);
  });

  it("el logro tiene tope de 200", () => {
    expect(validateLevel({ ...toLevelDraft(level), outcome: "x".repeat(201) }).outcome).toBe(
      "Máximo 200 caracteres.",
    );
  });

  it("levelChanges manda números y el logro limpio, solo si cambiaron", () => {
    expect(
      levelChanges(
        { weeksCount: " 6 ", daysPerWeek: "3", minutesPerSession: "0", outcome: " Nuevo " },
        level,
      ),
    ).toEqual({ weeksCount: 6, minutesPerSession: 0, outcome: "Nuevo" });
  });
});

it("publicIssues solo marca lo que cambió: una foto vieja que no se tocó no bloquea", () => {
  const odd = samplePlanTree({ imageKey: "plans/niños boxeo.jpg" });
  const base = toPublicDraft(odd);
  expect(publicIssues({ ...base, published: false }, odd)).toEqual({});
  expect(publicIssues({ ...base, imageKey: "/otra.jpg" }, odd).imageKey).toBeDefined();
  expect(publicIssues({ ...base, name: "" }, odd)).toEqual({ name: "Escribe el nombre del plan." });
});

it("dropMissing suelta un día de ejemplo que ya no está en el plan", () => {
  const withoutDays = samplePlanTree();
  withoutDays.levels[0]!.weeks = [];
  expect(dropMissing(draft(), withoutDays).sampleDayId).toBeNull();
  expect(dropMissing(draft(), plan)).toEqual(draft());
});

describe("cambios del nivel", () => {
  const level = plan.levels[0]!;

  it("isLevelDirty compara como texto: «06» es 6 y un dato viejo fuera de rango no cuenta", () => {
    expect(isLevelDirty({ ...toLevelDraft(level), weeksCount: "04" }, level)).toBe(false);
    expect(isLevelDirty({ ...toLevelDraft(level), weeksCount: "5" }, level)).toBe(true);
    expect(isLevelDirty({ ...toLevelDraft(level), weeksCount: "x" }, level)).toBe(true);
    const odd = { ...level, outcome: "x".repeat(250) };
    expect(isLevelDirty(toLevelDraft(odd), odd)).toBe(false);
  });

  it("levelIssues solo marca lo que cambió", () => {
    const odd = { ...level, outcome: "x".repeat(250) };
    expect(levelIssues({ ...toLevelDraft(odd), weeksCount: "6" }, odd)).toEqual({});
    expect(levelIssues({ ...toLevelDraft(odd), weeksCount: "60" }, odd)).toEqual({
      weeksCount: "Un número entero de 0 a 52.",
    });
  });
});
