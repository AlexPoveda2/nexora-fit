import {
  addBlock,
  addExercise,
  addVideo,
  blockLabel,
  canAddBlock,
  firstIssue,
  hasIssues,
  InvalidDayError,
  isDirty,
  isVideoIdFormat,
  MAX_BLOCKS,
  MAX_EXERCISES_PER_BLOCK,
  MAX_VIDEOS_PER_EXERCISE,
  moveBlock,
  moveExercise,
  nextBlockType,
  normalizeVideoId,
  position,
  rebaseDraft,
  removeBlock,
  removeExercise,
  removeVideo,
  restoreBlock,
  restoreExercise,
  setDayTitle,
  setDuration,
  toContent,
  toDraft,
  updateBlock,
  updateExercise,
  validateDraft,
  videoProblem,
  withUnknownVideos,
  type DayDraft,
} from "./day-draft";
import type { Day } from "./plan-tree";

const savedDay: Day = {
  id: "d1",
  number: 1,
  title: "Guardia y recto",
  durationMin: 50,
  blocks: [
    {
      type: "warmup",
      title: "Calentamiento",
      exercises: [
        {
          name: "Movilidad articular",
          sets: null,
          repsOrTime: "5 min",
          rest: null,
          notes: null,
          videoIds: ["GEN-MOV-001"],
        },
        {
          name: "Saltar lazo",
          sets: "3 rondas",
          repsOrTime: "1 min",
          rest: "30 s",
          notes: null,
          videoIds: [],
        },
      ],
    },
    {
      type: "main",
      title: null,
      exercises: [
        {
          name: "Combinación 1-2",
          sets: "3 rondas",
          repsOrTime: "2 min",
          rest: "1 min",
          notes: "Volver a la guardia",
          videoIds: ["BOX-GOL-001", "BOX-GOL-002"],
        },
      ],
    },
  ],
};

const draft = () => toDraft(savedDay);
const keys = (d: DayDraft) => d.blocks.map((block) => block.key);
const names = (d: DayDraft, blockIndex = 0) =>
  d.blocks[blockIndex]!.exercises.map((exercise) => exercise.name);
const block = (d: DayDraft, index: number) => d.blocks[index]!;
const exercise = (d: DayDraft, blockIndex: number, index: number) =>
  d.blocks[blockIndex]!.exercises[index]!;

describe("toDraft", () => {
  it("convierte el día guardado en texto editable con keys únicas", () => {
    const d = draft();

    expect(d.title).toBe("Guardia y recto");
    expect(d.durationMin).toBe("50");
    expect(block(d, 1).title).toBe("");
    expect(exercise(d, 0, 0)).toMatchObject({ sets: "", repsOrTime: "5 min", notes: "" });
    const all = [...keys(d), ...d.blocks.flatMap((b) => b.exercises.map((e) => e.key))];
    expect(new Set(all).size).toBe(all.length);
    expect(d.seq).toBe(all.length);
  });

  it("no comparte los arreglos de videos con el día guardado", () => {
    const d = draft();
    exercise(d, 1, 0).videoIds.push("BOX-GOL-003");
    expect(savedDay.blocks[1]!.exercises[0]!.videoIds).toEqual(["BOX-GOL-001", "BOX-GOL-002"]);
  });

  it("un día sin bloques (descanso) da un borrador sin bloques", () => {
    expect(toDraft({ ...savedDay, blocks: [] }).blocks).toEqual([]);
  });
});

describe("datos del día", () => {
  it("cambia título y duración sin tocar los bloques", () => {
    const d = draft();
    const next = setDuration(setDayTitle(d, "Defensa"), "45");
    expect(next).toMatchObject({ title: "Defensa", durationMin: "45" });
    expect(next.blocks).toBe(d.blocks);
    expect(d.title).toBe("Guardia y recto");
  });
});

describe("bloques", () => {
  it("el tipo que sigue: calentamiento, principal, vuelta a la calma y después otro", () => {
    let d: DayDraft = toDraft({ ...savedDay, blocks: [] });
    const types = [];
    for (let i = 0; i < 5; i++) {
      d = addBlock(d);
      types.push(d.blocks.at(-1)!.type);
    }
    expect(types).toEqual(["warmup", "main", "cooldown", "other", "other"]);
    expect(nextBlockType([])).toBe("warmup");
  });

  it("agrega al final un bloque vacío con key nueva", () => {
    const d = draft();
    const next = addBlock(d);

    expect(next.blocks).toHaveLength(3);
    expect(block(next, 2)).toEqual({
      key: `b${d.seq + 1}`,
      type: "cooldown",
      title: "",
      exercises: [],
    });
    expect(next.seq).toBe(d.seq + 1);
    expect(d.blocks).toHaveLength(2);
  });

  it("no pasa de 20 bloques", () => {
    let d = toDraft({ ...savedDay, blocks: [] });
    for (let i = 0; i < MAX_BLOCKS + 3; i++) d = addBlock(d);
    expect(d.blocks).toHaveLength(MAX_BLOCKS);
    expect(canAddBlock(d)).toBe(false);
  });

  it("cambia tipo y título", () => {
    const d = draft();
    const next = updateBlock(d, block(d, 1).key, { type: "other", title: "Sombra" });
    expect(block(next, 1)).toMatchObject({ type: "other", title: "Sombra" });
    expect(block(next, 0)).toBe(block(d, 0));
  });

  it("una key que no existe no cambia nada", () => {
    const d = draft();
    expect(updateBlock(d, "nada", { title: "x" })).toBe(d);
    expect(moveBlock(d, "nada", 1)).toBe(d);
    expect(removeBlock(d, "nada")).toEqual({ draft: d, removed: null });
  });

  it("mueve ↑↓ y no sale de los bordes", () => {
    const d = draft();
    const [first, second] = keys(d);

    expect(keys(moveBlock(d, second!, -1))).toEqual([second, first]);
    expect(keys(moveBlock(d, first!, 1))).toEqual([second, first]);
    expect(moveBlock(d, first!, -1)).toBe(d);
    expect(moveBlock(d, second!, 1)).toBe(d);
  });

  it("dice si es el primero o el último", () => {
    const d = draft();
    expect(position(d.blocks, block(d, 0).key)).toEqual({ isFirst: true, isLast: false });
    expect(position(d.blocks, block(d, 1).key)).toEqual({ isFirst: false, isLast: true });
  });

  it("borra y deshace en la misma posición", () => {
    const d = draft();
    const { draft: without, removed } = removeBlock(d, block(d, 0).key);

    expect(keys(without)).toEqual([block(d, 1).key]);
    expect(removed).toEqual({ block: block(d, 0), index: 0 });
    expect(restoreBlock(without, removed!)).toEqual({ draft: d, restored: true });
  });

  it("deshacer conserva lo que se editó después y no duplica", () => {
    const d = draft();
    const { draft: without, removed } = removeBlock(d, block(d, 0).key);
    const edited = setDayTitle(without, "Otro título");

    const { draft: restored } = restoreBlock(edited, removed!);
    expect(restored.title).toBe("Otro título");
    expect(keys(restored)).toEqual(keys(d));
    expect(restoreBlock(restored, removed!)).toEqual({ draft: restored, restored: true });
  });

  it("si ahora hay menos bloques, el restaurado va al final", () => {
    const d = addBlock(draft());
    const { draft: without, removed } = removeBlock(d, block(d, 2).key);
    const { draft: fewer } = removeBlock(without, block(without, 1).key);

    expect(keys(restoreBlock(fewer, removed!).draft)).toEqual([block(d, 0).key, block(d, 2).key]);
  });

  it("con 20 bloques no se puede deshacer y lo dice", () => {
    let d = draft();
    const { draft: without, removed } = removeBlock(d, block(d, 0).key);
    d = without;
    while (canAddBlock(d)) d = addBlock(d);

    expect(restoreBlock(d, removed!)).toEqual({ draft: d, restored: false });
  });

  it("deshacer en un borrador recargado no repite keys", () => {
    const d = addBlock(draft());
    const { removed } = removeBlock(d, block(d, 2).key);
    // Se guardó y el editor recargó el día siguiendo el contador anterior.
    const reloaded = toDraft(savedDay, d.seq);
    const { draft: restored } = restoreBlock(reloaded, removed!);
    const next = addExercise(addBlock(restored), block(restored, 0).key);

    const all = [...keys(next), ...next.blocks.flatMap((b) => b.exercises.map((e) => e.key))];
    expect(new Set(all).size).toBe(all.length);
  });

  it("muestra el título o, si no tiene, el nombre del tipo", () => {
    expect(blockLabel({ type: "main", title: "  " })).toBe("Trabajo principal");
    expect(blockLabel({ type: "main", title: "Sombra" })).toBe("Sombra");
  });
});

describe("ejercicios", () => {
  it("agrega al final del bloque un ejercicio vacío", () => {
    const d = draft();
    const next = addExercise(d, block(d, 1).key);

    expect(names(next, 1)).toEqual(["Combinación 1-2", ""]);
    expect(exercise(next, 1, 1)).toEqual({
      key: `e${d.seq + 1}`,
      name: "",
      sets: "",
      repsOrTime: "",
      rest: "",
      notes: "",
      videoIds: [],
    });
    expect(block(next, 0)).toBe(block(d, 0));
  });

  it("no pasa de 50 ejercicios por bloque", () => {
    let d = draft();
    for (let i = 0; i < MAX_EXERCISES_PER_BLOCK + 2; i++) d = addExercise(d, block(d, 0).key);
    expect(block(d, 0).exercises).toHaveLength(MAX_EXERCISES_PER_BLOCK);
  });

  it("edita un campo sin tocar los demás", () => {
    const d = draft();
    const next = updateExercise(d, block(d, 0).key, exercise(d, 0, 1).key, { rest: "45 s" });
    expect(exercise(next, 0, 1)).toEqual({ ...exercise(d, 0, 1), rest: "45 s" });
    expect(exercise(next, 0, 0)).toBe(exercise(d, 0, 0));
  });

  it("mueve ↑↓ dentro del bloque, sin saltar a otro", () => {
    const d = draft();
    const warmup = block(d, 0).key;
    const [lazo, movilidad] = [exercise(d, 0, 1).key, exercise(d, 0, 0).key];

    expect(names(moveExercise(d, warmup, lazo, -1))).toEqual([
      "Saltar lazo",
      "Movilidad articular",
    ]);
    expect(names(moveExercise(d, warmup, movilidad, 1))).toEqual([
      "Saltar lazo",
      "Movilidad articular",
    ]);
    expect(moveExercise(d, warmup, movilidad, -1)).toBe(d);
    expect(moveExercise(d, warmup, lazo, 1)).toBe(d);
    // El único del bloque principal no se mueve a ningún lado.
    expect(moveExercise(d, block(d, 1).key, exercise(d, 1, 0).key, -1)).toBe(d);
  });

  it("borra y deshace en su bloque y su posición", () => {
    const d = draft();
    const { draft: without, removed } = removeExercise(d, block(d, 0).key, exercise(d, 0, 0).key);

    expect(names(without)).toEqual(["Saltar lazo"]);
    expect(removed).toEqual({ blockKey: block(d, 0).key, exercise: exercise(d, 0, 0), index: 0 });
    expect(restoreExercise(without, removed!)).toEqual({ draft: d, restored: true });
    expect(restoreExercise(restoreExercise(without, removed!).draft, removed!)).toEqual({
      draft: d,
      restored: true,
    });
  });

  it("deshacer no hace nada si su bloque también se borró", () => {
    const d = draft();
    const { draft: without, removed } = removeExercise(d, block(d, 0).key, exercise(d, 0, 0).key);
    const { draft: noBlock } = removeBlock(without, block(d, 0).key);

    expect(restoreExercise(noBlock, removed!)).toEqual({ draft: noBlock, restored: false });
  });

  it("deshacer no se puede si el bloque llegó a 50 ejercicios", () => {
    const d = draft();
    const { draft: without, removed } = removeExercise(d, block(d, 0).key, exercise(d, 0, 0).key);
    let full = without;
    while (block(full, 0).exercises.length < MAX_EXERCISES_PER_BLOCK) {
      full = addExercise(full, block(full, 0).key);
    }

    expect(restoreExercise(full, removed!)).toEqual({ draft: full, restored: false });
  });

  it("borrar un ejercicio que no existe no cambia nada", () => {
    const d = draft();
    expect(removeExercise(d, block(d, 0).key, "nada")).toEqual({ draft: d, removed: null });
    expect(removeExercise(d, "nada", exercise(d, 0, 0).key)).toEqual({ draft: d, removed: null });
  });
});

describe("videos de un ejercicio", () => {
  const target = (d: DayDraft) => [block(d, 0).key, exercise(d, 0, 1).key] as const;

  it("normaliza el ID y lo agrega", () => {
    const d = draft();
    const { draft: next, problem } = addVideo(d, ...target(d), "  box-gol-003 ");
    expect(problem).toBeNull();
    expect(exercise(next, 0, 1).videoIds).toEqual(["BOX-GOL-003"]);
  });

  it.each([
    ["sin la forma BOX-GOL-001", "golpe recto", "format"],
    ["con número 000", "BOX-GOL-000", "format"],
    ["repetido", "gen-mov-001", "duplicate"],
  ])("rechaza un ID %s", (_caso, raw, problem) => {
    const d = draft();
    const result = addVideo(d, block(d, 0).key, exercise(d, 0, 0).key, raw);
    expect(result).toEqual({ draft: d, problem });
  });

  it("no pasa de 10 videos por ejercicio", () => {
    let d = draft();
    for (let i = 1; i <= MAX_VIDEOS_PER_EXERCISE; i++) {
      d = addVideo(d, ...target(d), `BOX-GOL-${String(i).padStart(3, "0")}`).draft;
    }
    expect(addVideo(d, ...target(d), "BOX-GOL-099")).toEqual({ draft: d, problem: "limit" });
  });

  it("videoProblem revisa antes de agregar, sin tocar el borrador", () => {
    expect(videoProblem({ videoIds: [] }, " box-gol-003")).toBeNull();
    expect(videoProblem({ videoIds: [] }, "golpe")).toBe("format");
    expect(videoProblem({ videoIds: ["BOX-GOL-003"] }, "box-gol-003")).toBe("duplicate");
    const full = Array.from({ length: MAX_VIDEOS_PER_EXERCISE }, (_, i) => `BOX-GOL-${i + 101}`);
    expect(videoProblem({ videoIds: full }, "BOX-GOL-001")).toBe("limit");
  });

  it("un ejercicio o bloque que no existe no cambia nada", () => {
    const d = draft();
    expect(addVideo(d, block(d, 0).key, "nada", "BOX-GOL-001")).toEqual({
      draft: d,
      problem: "missing",
    });
    expect(updateExercise(d, block(d, 0).key, "nada", { name: "x" })).toBe(d);
    expect(removeVideo(d, block(d, 0).key, exercise(d, 0, 0).key, "BOX-ZZZ-001")).toBe(d);
    expect(moveExercise(d, "nada", exercise(d, 0, 0).key, 1)).toBe(d);
    expect(addExercise(d, "nada")).toBe(d);
  });

  it("quita un video", () => {
    const d = draft();
    const next = removeVideo(d, block(d, 1).key, exercise(d, 1, 0).key, "BOX-GOL-001");
    expect(exercise(next, 1, 0).videoIds).toEqual(["BOX-GOL-002"]);
  });

  it("reconoce la forma del ID", () => {
    expect(normalizeVideoId(" cal-fun-010 ")).toBe("CAL-FUN-010");
    expect(isVideoIdFormat("CAL-FUN-010")).toBe(true);
    expect(isVideoIdFormat("CAL-FUN-10")).toBe(false);
    expect(isVideoIdFormat("CALI-FUN-010")).toBe(false);
  });
});

describe("toContent", () => {
  it("devuelve el día guardado sin cambios si no se editó", () => {
    const { title, durationMin, blocks } = savedDay;
    expect(toContent(draft())).toEqual({ title, durationMin, blocks });
  });

  it("recorta, manda vacíos como null y ordena los videos por ID", () => {
    let d = draft();
    d = setDayTitle(setDuration(d, " 45 "), "  Defensa ");
    d = updateBlock(d, block(d, 0).key, { title: "   " });
    d = updateExercise(d, block(d, 0).key, exercise(d, 0, 1).key, { sets: " ", notes: " Suave " });
    d = addVideo(d, block(d, 1).key, exercise(d, 1, 0).key, "BOX-GOL-010").draft;
    d = addVideo(d, block(d, 1).key, exercise(d, 1, 0).key, "BOX-DEF-001").draft;

    const content = toContent(d);
    expect(content.title).toBe("Defensa");
    expect(content.durationMin).toBe(45);
    expect(content.blocks[0]!.title).toBeNull();
    expect(content.blocks[0]!.exercises[1]).toMatchObject({ sets: null, notes: "Suave" });
    expect(content.blocks[1]!.exercises[0]!.videoIds).toEqual([
      "BOX-DEF-001",
      "BOX-GOL-001",
      "BOX-GOL-002",
      "BOX-GOL-010",
    ]);
  });
});

describe("isDirty", () => {
  it("recién cargado no tiene cambios", () => {
    expect(isDirty(draft(), savedDay)).toBe(false);
  });

  it("un espacio de más o el orden de los videos no cuentan como cambio", () => {
    let d = setDayTitle(draft(), "Guardia y recto  ");
    d = removeVideo(d, block(d, 1).key, exercise(d, 1, 0).key, "BOX-GOL-001");
    d = addVideo(d, block(d, 1).key, exercise(d, 1, 0).key, "BOX-GOL-001").draft;
    expect(isDirty(d, savedDay)).toBe(false);
  });

  it.each([
    ["mover un bloque", (d: DayDraft) => moveBlock(d, block(d, 1).key, -1)],
    ["agregar un ejercicio", (d: DayDraft) => addExercise(d, block(d, 0).key)],
    ["cambiar la duración", (d: DayDraft) => setDuration(d, "55")],
    [
      "borrar un video",
      (d: DayDraft) => removeVideo(d, block(d, 0).key, exercise(d, 0, 0).key, "GEN-MOV-001"),
    ],
  ])("%s es un cambio", (_caso, edit) => {
    expect(isDirty(edit(draft()), savedDay)).toBe(true);
  });

  it("deshacer un borrado deja el día sin cambios", () => {
    const d = draft();
    const { draft: without, removed } = removeBlock(d, block(d, 0).key);
    expect(isDirty(without, savedDay)).toBe(true);
    expect(isDirty(restoreBlock(without, removed!).draft, savedDay)).toBe(false);
  });

  it("vaciar la duración de un día de 0 minutos es un cambio", () => {
    const rest = { ...savedDay, durationMin: 0, blocks: [] };
    expect(isDirty(setDuration(toDraft(rest), ""), rest)).toBe(true);
    expect(isDirty(setDuration(toDraft(rest), " 0 "), rest)).toBe(false);
  });
});

describe("validateDraft", () => {
  it("un día bien armado no tiene problemas", () => {
    const issues = validateDraft(draft());
    expect(hasIssues(issues)).toBe(false);
    expect(firstIssue(issues, draft())).toBeNull();
  });

  it("un día de descanso (sin bloques) se puede guardar", () => {
    expect(hasIssues(validateDraft(toDraft({ ...savedDay, blocks: [] })))).toBe(false);
  });

  it.each([
    ["", "Escribe el título del día."],
    ["   ", "Escribe el título del día."],
    ["x".repeat(121), "Máximo 120 caracteres."],
  ])("título %j", (title, message) => {
    expect(validateDraft(setDayTitle(draft(), title)).title).toBe(message);
  });

  it("título de 120 caracteres vale", () => {
    expect(validateDraft(setDayTitle(draft(), "x".repeat(120))).title).toBeUndefined();
  });

  it.each([
    ["", "Escribe la duración en minutos."],
    ["50.5", "Un número de minutos entre 0 y 600."],
    ["-5", "Un número de minutos entre 0 y 600."],
    ["601", "Un número de minutos entre 0 y 600."],
    ["cincuenta", "Un número de minutos entre 0 y 600."],
  ])("duración %j", (duration, message) => {
    expect(validateDraft(setDuration(draft(), duration)).durationMin).toBe(message);
  });

  it.each(["0", "600", " 45 "])("duración %j vale", (duration) => {
    expect(validateDraft(setDuration(draft(), duration)).durationMin).toBeUndefined();
  });

  it("marca el título de bloque largo en su bloque", () => {
    const d = draft();
    const issues = validateDraft(updateBlock(d, block(d, 1).key, { title: "x".repeat(121) }));
    expect(issues.block).toEqual({ [block(d, 1).key]: { title: "Máximo 120 caracteres." } });
  });

  it("marca cada problema en su ejercicio y solo en ese", () => {
    let d = addExercise(draft(), block(draft(), 1).key);
    const added = exercise(d, 1, 1).key;
    d = updateExercise(d, block(d, 0).key, exercise(d, 0, 1).key, {
      name: "x".repeat(161),
      sets: "x".repeat(61),
      repsOrTime: "x".repeat(60),
      rest: "x".repeat(61),
      notes: "x".repeat(301),
    });

    const issues = validateDraft(d);
    expect(issues.exercise).toEqual({
      [exercise(d, 0, 1).key]: {
        name: "Máximo 160 caracteres.",
        sets: "Máximo 60 caracteres.",
        rest: "Máximo 60 caracteres.",
        notes: "Máximo 300 caracteres.",
      },
      [added]: { name: "Escribe el nombre del ejercicio." },
    });
  });

  it("marca de más de 20 bloques y de más de 10 videos (un día que ya venía así)", () => {
    const many = toDraft({
      ...savedDay,
      blocks: Array.from({ length: MAX_BLOCKS + 1 }, () => ({
        type: "main" as const,
        title: null,
        exercises: [],
      })),
    });
    expect(validateDraft(many).blocks).toBe("Máximo 20 bloques por día.");
    expect(firstIssue(validateDraft(many), many)).toEqual({ kind: "day", field: "blocks" });

    const ids = Array.from({ length: 11 }, (_, i) => `BOX-GOL-${String(i + 1).padStart(3, "0")}`);
    const crowded = toDraft({
      ...savedDay,
      blocks: [
        {
          type: "main",
          title: null,
          exercises: [
            {
              name: "Sombra",
              sets: null,
              repsOrTime: null,
              rest: null,
              notes: null,
              videoIds: ids,
            },
          ],
        },
      ],
    });
    expect(validateDraft(crowded).exercise).toEqual({
      [exercise(crowded, 0, 0).key]: { videos: "Máximo 10 videos por ejercicio." },
    });
  });

  it("cuenta caracteres como la API: un emoji vale uno", () => {
    const d = draft();
    const notes = `${"x".repeat(299)}💪`;
    const next = updateExercise(d, block(d, 0).key, exercise(d, 0, 0).key, { notes });
    expect(validateDraft(next).exercise).toEqual({});
  });

  it("marca un bloque con más de 50 ejercicios (un día que ya venía así)", () => {
    const crowded = toDraft({
      ...savedDay,
      blocks: [
        {
          type: "main",
          title: null,
          exercises: Array.from({ length: MAX_EXERCISES_PER_BLOCK + 1 }, (_, i) => ({
            name: `Ejercicio ${i + 1}`,
            sets: null,
            repsOrTime: null,
            rest: null,
            notes: null,
            videoIds: [],
          })),
        },
      ],
    });
    const issues = validateDraft(crowded);
    expect(issues.block).toEqual({
      [block(crowded, 0).key]: { exercises: "Máximo 50 ejercicios por bloque." },
    });
    expect(firstIssue(issues, crowded)).toEqual({ kind: "block", key: block(crowded, 0).key });
  });

  it("el primer problema sigue el orden de la pantalla", () => {
    let d = draft();
    d = updateExercise(d, block(d, 1).key, exercise(d, 1, 0).key, { name: "" });
    d = updateExercise(d, block(d, 0).key, exercise(d, 0, 1).key, { notes: "x".repeat(301) });
    expect(firstIssue(validateDraft(d), d)).toEqual({
      kind: "exercise",
      key: exercise(d, 0, 1).key,
      field: "notes",
    });

    const moved = moveBlock(d, block(d, 1).key, -1);
    expect(firstIssue(validateDraft(moved), moved)).toEqual({
      kind: "exercise",
      key: exercise(d, 1, 0).key,
      field: "name",
    });

    const withTitle = setDayTitle(d, "");
    expect(firstIssue(validateDraft(withTitle), withTitle)).toEqual({
      kind: "day",
      field: "title",
    });

    const withDuration = setDuration(d, "");
    expect(firstIssue(validateDraft(withDuration), withDuration)).toEqual({
      kind: "day",
      field: "durationMin",
    });

    const withBlock = updateBlock(d, block(d, 1).key, { title: "x".repeat(121) });
    expect(firstIssue(validateDraft(withBlock), withBlock)).toEqual({
      kind: "exercise",
      key: exercise(d, 0, 1).key,
      field: "notes",
    });
    const blockFirst = moveBlock(withBlock, block(d, 1).key, -1);
    expect(firstIssue(validateDraft(blockFirst), blockFirst)).toEqual({
      kind: "block",
      key: block(d, 1).key,
    });
  });
});

describe("withUnknownVideos", () => {
  it("marca los ejercicios que usan IDs que no existen", () => {
    const d = draft();
    const issues = withUnknownVideos(validateDraft(d), d, ["BOX-GOL-002", "GEN-MOV-001"]);

    expect(issues.exercise).toEqual({
      [exercise(d, 0, 0).key]: { videos: "Este video no existe en la biblioteca: GEN-MOV-001." },
      [exercise(d, 1, 0).key]: { videos: "Este video no existe en la biblioteca: BOX-GOL-002." },
    });
    expect(hasIssues(issues)).toBe(true);
    expect(firstIssue(issues, d)).toEqual({
      kind: "exercise",
      key: exercise(d, 0, 0).key,
      field: "videos",
    });
  });

  it("usa el plural y conserva los otros problemas del ejercicio", () => {
    let d = draft();
    d = updateExercise(d, block(d, 1).key, exercise(d, 1, 0).key, { name: "" });
    const issues = withUnknownVideos(validateDraft(d), d, ["box-gol-001", "BOX-GOL-002"]);

    expect(issues.exercise[exercise(d, 1, 0).key]).toEqual({
      name: "Escribe el nombre del ejercicio.",
      videos: "Estos videos no existen en la biblioteca: BOX-GOL-001, BOX-GOL-002.",
    });
  });

  it("sin IDs o con IDs que nadie usa, nada cambia", () => {
    const d = draft();
    const issues = validateDraft(d);
    expect(withUnknownVideos(issues, d, [])).toBe(issues);
    expect(hasIssues(withUnknownVideos(issues, d, ["RUN-TEC-001"]))).toBe(false);
  });
});

it("InvalidDayError lleva los problemas y es un AppError INVALID_DAY", () => {
  const issues = validateDraft(setDayTitle(draft(), ""));
  const error = new InvalidDayError(issues);
  expect(error).toMatchObject({ code: "INVALID_DAY", status: 422, issues });
  expect(error.name).toBe("InvalidDayError");
});

describe("rebaseDraft", () => {
  it("toma lo guardado y conserva las keys por posición", () => {
    const sent = addBlock(setDayTitle(draft(), "  Guardia "));
    const saved: Day = { ...savedDay, title: "Guardia", blocks: toContent(sent).blocks };

    const next = rebaseDraft(sent, saved);

    expect(next.title).toBe("Guardia");
    expect(next.blocks.map((b) => b.key)).toEqual(sent.blocks.map((b) => b.key));
    expect(next.blocks[0]!.exercises.map((e) => e.key)).toEqual(
      sent.blocks[0]!.exercises.map((e) => e.key),
    );
    expect(isDirty(next, saved)).toBe(false);
  });

  it("si lo guardado trae más, lo nuevo recibe keys que no chocan", () => {
    const sent = draft();
    const saved: Day = {
      ...savedDay,
      blocks: [...savedDay.blocks, { type: "other", title: null, exercises: [] }],
    };

    const next = rebaseDraft(sent, saved);
    const keys = next.blocks.map((b) => b.key);

    expect(new Set(keys).size).toBe(keys.length);
    expect(next.seq).toBeGreaterThan(sent.seq);
  });
});
