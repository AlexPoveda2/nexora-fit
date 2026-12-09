import { AppError } from "@/shared/domain/errors";

import {
  combineEquipment,
  normalizeAnswers,
  parseOtherEquipment,
  rejectedField,
  splitEquipment,
} from "./questionnaire";

it("separa el equipo escrito por comas o saltos de línea, sin vacíos", () => {
  expect(parseOtherEquipment(" Rueda abdominal, step,\n, ")).toEqual(["Rueda abdominal", "step"]);
});

it("une casillas (en el orden del formulario) y lo escrito, sin repetidos", () => {
  expect(combineEquipment(["Mancuernas", "Lazo"], "lazo, Step")).toEqual([
    "Lazo",
    "Mancuernas",
    "Step",
  ]);
  expect(combineEquipment([], "")).toEqual([]);
});

it("al precargar marca las casillas conocidas y deja el resto en «Otro»", () => {
  expect(splitEquipment(["lazo", "Rueda abdominal", "Step"])).toEqual({
    checked: ["Lazo"],
    other: "Rueda abdominal, Step",
  });
});

it("limpia los textos: lesiones vacías como null y deportes en orden", () => {
  expect(
    normalizeAnswers({
      goal: "  Bajar de peso ",
      sports: ["RUN", "BOX"],
      level: "basic",
      daysAvailable: 4,
      injuries: "   ",
      equipment: ["Lazo", " lazo ", ""],
      age: 29,
    }),
  ).toEqual({
    goal: "Bajar de peso",
    sports: ["BOX", "RUN"],
    level: "basic",
    daysAvailable: 4,
    injuries: null,
    equipment: ["Lazo"],
    age: 29,
  });
});

it("traduce details.field de INVALID_QUESTIONNAIRE al campo del formulario", () => {
  const invalid = (field: unknown) =>
    new AppError("INVALID_QUESTIONNAIRE", 422, undefined, { field });
  expect(rejectedField(invalid("days_available"))).toBe("daysAvailable");
  expect(rejectedField(invalid("age"))).toBe("age");
  expect(rejectedField(invalid("otro"))).toBeNull();
  expect(rejectedField(new AppError("VALIDATION_ERROR", 422))).toBeNull();
  expect(rejectedField(new Error("x"))).toBeNull();
});
