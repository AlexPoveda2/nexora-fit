import { AppError } from "@/shared/domain/errors";
import {
  DAY_ID,
  FakePlansEditorRepository,
  sampleDay,
} from "@/test/fakes/fake-plans-editor-repository";

import { InvalidDayError, setDayTitle, toDraft, updateExercise } from "../../domain/day-draft";

import { saveDay } from "./save-day";

it("valida y guarda el día con un solo PUT; devuelve el árbol guardado", async () => {
  const repo = new FakePlansEditorRepository();
  const draft = setDayTitle(toDraft(sampleDay()), "  Defensa ");

  const tree = await saveDay(repo, DAY_ID, draft);

  expect(repo.callsTo("saveDayContent")).toHaveLength(1);
  const [dayId, content] = repo.callsTo("saveDayContent")[0]!;
  expect(dayId).toBe(DAY_ID);
  expect(content).toMatchObject({ title: "Defensa", durationMin: 50 });
  expect(tree.levels[0]!.weeks[0]!.days[0]!.title).toBe("Defensa");
});

it("con problemas falla con InvalidDayError y no llama a la API", async () => {
  const repo = new FakePlansEditorRepository();
  const base = toDraft(sampleDay());
  const block = base.blocks[1]!;
  const draft = updateExercise(base, block.key, block.exercises[0]!.key, { name: " " });

  const error = await saveDay(repo, DAY_ID, draft).catch((e: unknown) => e);

  expect(error).toBeInstanceOf(InvalidDayError);
  expect((error as InvalidDayError).issues.exercise).toEqual({
    [block.exercises[0]!.key]: { name: "Escribe el nombre del ejercicio." },
  });
  expect(repo.callsTo("saveDayContent")).toEqual([]);
});

it("deja pasar el UNKNOWN_VIDEO_IDS de la API con sus IDs", async () => {
  const repo = new FakePlansEditorRepository({ libraryIds: ["BOX-GOL-001"] });

  const error = await saveDay(repo, DAY_ID, toDraft(sampleDay())).catch((e: unknown) => e);

  expect(error).toBeInstanceOf(AppError);
  expect(error).toMatchObject({
    code: "UNKNOWN_VIDEO_IDS",
    details: { video_ids: ["BOX-GOL-002"] },
  });
});
