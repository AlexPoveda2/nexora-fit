import { sampleDay, sampleRoutinePreview } from "@/test/fakes/fake-plans-editor-repository";

import { toDraft } from "./day-draft";
import {
  exerciseDetails,
  loadParsedDay,
  MAX_ROUTINE_TEXT,
  routineTextIssue,
  suggestedDayIndex,
} from "./routine-import";

describe("routineTextIssue", () => {
  it("pide el texto si está vacío o solo tiene espacios", () => {
    expect(routineTextIssue("")).toBe("Pega el texto de la rutina.");
    expect(routineTextIssue("  \n ")).toBe("Pega el texto de la rutina.");
  });

  it("acepta hasta el tope de la API y rechaza uno más", () => {
    expect(routineTextIssue("x".repeat(MAX_ROUTINE_TEXT))).toBeUndefined();
    expect(routineTextIssue("x".repeat(MAX_ROUTINE_TEXT + 1))).toMatch(/muy largo/);
  });

  it("cuenta un emoji como un carácter, igual que la API", () => {
    expect(routineTextIssue("💪".repeat(MAX_ROUTINE_TEXT))).toBeUndefined();
  });
});

it("propone el día con la misma semana y número; si no está, el primero", () => {
  const days = [
    { week: 1, number: 1 },
    { week: 1, number: 2 },
    { week: 2, number: 1 },
  ];
  expect(suggestedDayIndex(days, { week: 2, number: 1 })).toBe(2);
  expect(suggestedDayIndex(days, { week: 3, number: 1 })).toBe(0);
  expect(suggestedDayIndex([], { week: 1, number: 1 })).toBe(0);
});

it("resume series, tiempo y descanso sin los vacíos", () => {
  expect(exerciseDetails({ sets: "3 rondas", repsOrTime: "2 min", rest: "1 min" })).toBe(
    "3 rondas · 2 min · descanso 1 min",
  );
  expect(exerciseDetails({ sets: null, repsOrTime: "5 min", rest: null })).toBe("5 min");
  expect(exerciseDetails({ sets: null, repsOrTime: null, rest: null })).toBe("");
});

describe("loadParsedDay", () => {
  const [withMinutes, withoutMinutes] = sampleRoutinePreview().days;

  it("reemplaza título, duración y bloques, con keys nuevas que siguen el contador", () => {
    const draft = toDraft(sampleDay());
    const loaded = loadParsedDay(draft, withMinutes!);

    expect(loaded.title).toBe("Lunes");
    expect(loaded.durationMin).toBe("45");
    expect(loaded.blocks.map((b) => b.title)).toEqual([
      "Calentamiento (10 min)",
      "Trabajo principal (30 min)",
    ]);
    expect(loaded.blocks[0]!.exercises[0]).toMatchObject({
      name: "Saltar lazo",
      sets: "3 rondas",
      notes: "",
      videoIds: ["GEN-MOV-404"],
    });
    const keys = loaded.blocks.flatMap((b) => [b.key, ...b.exercises.map((e) => e.key)]);
    const oldKeys = draft.blocks.flatMap((b) => [b.key, ...b.exercises.map((e) => e.key)]);
    expect(keys.some((key) => oldKeys.includes(key))).toBe(false);
    expect(loaded.seq).toBeGreaterThan(draft.seq);
  });

  it("sin minutos en el texto se queda la duración del día; sin título, el título del día", () => {
    const draft = toDraft(sampleDay());
    const loaded = loadParsedDay(draft, { ...withoutMinutes!, title: "  " });

    expect(loaded.durationMin).toBe("50");
    expect(loaded.title).toBe("Guardia y recto");
  });
});
