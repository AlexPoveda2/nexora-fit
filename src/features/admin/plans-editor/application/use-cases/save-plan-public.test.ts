import {
  FakePlansEditorRepository,
  samplePlanTree,
} from "@/test/fakes/fake-plans-editor-repository";

import { InvalidPlanFormError, toLevelDraft, toPublicDraft } from "../../domain/plan-public";

import { saveLevelSummary, savePlanPublic } from "./save-plan-public";

it("savePlanPublic manda solo lo que cambió y devuelve el árbol guardado", async () => {
  const repo = new FakePlansEditorRepository();
  const plan = samplePlanTree();

  const tree = await savePlanPublic(repo, plan, { ...toPublicDraft(plan), tagline: " Otra " });

  expect(repo.callsTo("updatePlan")).toEqual([[plan.id, { tagline: "Otra" }]]);
  expect(tree.tagline).toBe("Otra");
});

it("savePlanPublic sin cambios no llama a la API", async () => {
  const repo = new FakePlansEditorRepository();
  const plan = samplePlanTree();

  await expect(savePlanPublic(repo, plan, toPublicDraft(plan))).resolves.toBe(plan);
  expect(repo.callsTo("updatePlan")).toEqual([]);
});

it("savePlanPublic con problemas falla con InvalidPlanFormError y no llama a la API", async () => {
  const repo = new FakePlansEditorRepository();
  const plan = samplePlanTree();

  const error = await savePlanPublic(repo, plan, { ...toPublicDraft(plan), name: "" }).catch(
    (e: unknown) => e,
  );

  expect(error).toBeInstanceOf(InvalidPlanFormError);
  expect((error as InvalidPlanFormError<string>).issues).toEqual({
    name: "Escribe el nombre del plan.",
  });
  expect(repo.callsTo("updatePlan")).toEqual([]);
});

it("saveLevelSummary valida y manda los números que cambiaron", async () => {
  const repo = new FakePlansEditorRepository();
  const plan = samplePlanTree();
  const level = plan.levels[0]!;

  await expect(
    saveLevelSummary(repo, plan, level, { ...toLevelDraft(level), daysPerWeek: "9" }),
  ).rejects.toBeInstanceOf(InvalidPlanFormError);
  const tree = await saveLevelSummary(repo, plan, level, {
    ...toLevelDraft(level),
    weeksCount: "6",
  });

  expect(repo.callsTo("updateLevel")).toEqual([[level.id, { weeksCount: 6 }]]);
  expect(tree.levels[0]!.weeksCount).toBe(6);
});
