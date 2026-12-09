import { FakePlansEditorRepository } from "@/test/fakes/fake-plans-editor-repository";

import { InvalidRoutineTextError } from "../../domain/routine-import";

import { previewRoutine } from "./preview-routine";

it("manda el texto tal cual y devuelve la vista previa", async () => {
  const repo = new FakePlansEditorRepository();

  const preview = await previewRoutine(repo, "SEMANA 1 · DÍA 1 (Lunes) · 45 min\n");

  expect(repo.callsTo("parseRoutine")).toEqual([["SEMANA 1 · DÍA 1 (Lunes) · 45 min\n"]]);
  expect(preview.days).toHaveLength(2);
});

it("con el texto vacío falla sin llamar a la API", async () => {
  const repo = new FakePlansEditorRepository();

  const error = await previewRoutine(repo, "   ").catch((e: unknown) => e);

  expect(error).toBeInstanceOf(InvalidRoutineTextError);
  expect((error as InvalidRoutineTextError).issue).toBe("Pega el texto de la rutina.");
  expect(repo.callsTo("parseRoutine")).toEqual([]);
});
