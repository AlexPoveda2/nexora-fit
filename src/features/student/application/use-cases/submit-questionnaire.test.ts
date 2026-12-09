import { AppError } from "@/shared/domain/errors";
import { FakeStudentRepository, sampleOverview } from "@/test/fakes/fake-student-repository";

import { submitQuestionnaire } from "./submit-questionnaire";

const answers = {
  goal: " Aprender a boxear ",
  sports: ["BOX" as const],
  level: "basic" as const,
  daysAvailable: 3,
  injuries: "",
  equipment: ["Lazo", "lazo"],
  age: 31,
};

it("guarda las respuestas limpias y devuelve lo guardado", async () => {
  const repo = new FakeStudentRepository();

  const saved = await submitQuestionnaire(repo, answers);

  expect(repo.callsTo("saveQuestionnaire")).toEqual([
    [{ ...answers, goal: "Aprender a boxear", injuries: null, equipment: ["Lazo"] }],
  ]);
  expect(saved.submittedAt).toBe(saved.updatedAt);
});

it("deja pasar el NO_ACCESS de la API sin acceso directo vigente", async () => {
  const repo = new FakeStudentRepository({
    overview: {
      ...sampleOverview,
      directAccess: { active: false, daysLeft: 0, questionnaireCompleted: false },
    },
  });

  const error = await submitQuestionnaire(repo, answers).catch((e: unknown) => e);

  expect(error).toBeInstanceOf(AppError);
  expect(error).toMatchObject({ code: "NO_ACCESS" });
});
