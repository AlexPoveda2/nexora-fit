import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

import { AppError } from "@/shared/domain/errors";
import { Toaster } from "@/shared/ui/sonner";
import {
  DAY_ID,
  FakePlansEditorRepository,
  PLAN_ID,
  samplePlanTree,
} from "@/test/fakes/fake-plans-editor-repository";
import { mockRouter } from "@/test/next-navigation";
import { renderWithContainer } from "@/test/render";

import { DayEditorView } from "./day-editor-view";

// Radix Select usa APIs de puntero y scroll que jsdom no trae.
beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => undefined;
  Element.prototype.setPointerCapture ??= () => undefined;
  Element.prototype.scrollIntoView ??= () => undefined;
});

// Los toasts de sonner viven fuera de React: que no pasen de una prueba a otra.
afterEach(() => toast.dismiss());

function setup(plansEditor = new FakePlansEditorRepository(), dayId = DAY_ID) {
  const user = userEvent.setup();
  renderWithContainer(
    <>
      <DayEditorView planId={PLAN_ID} dayId={dayId} />
      <Toaster />
    </>,
    { plansEditor },
  );
  return { user, plansEditor };
}

const blockRegion = (name: RegExp) => screen.getByRole("region", { name });
const exerciseItem = (name: RegExp) => screen.getByRole("listitem", { name });
const saveBar = () => screen.queryByRole("region", { name: "Cambios sin guardar" });

async function ready() {
  return screen.findByRole("heading", { level: 1, name: "Guardia y recto" });
}

it("muestra el día con su ubicación, sus bloques y ejercicios, sin barra de guardar", async () => {
  setup();
  await ready();

  expect(screen.getByText("Básico · Semana 1 · Día 1")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Boxeo/ })).toHaveAttribute(
    "href",
    `/admin/planes/${PLAN_ID}`,
  );
  expect(screen.getByLabelText("Título del día")).toHaveValue("Guardia y recto");
  expect(screen.getByLabelText("Duración (min)")).toHaveValue("50");
  expect(blockRegion(/^Bloque 1 · Calentamiento/)).toBeInTheDocument();
  const combo = exerciseItem(/^Ejercicio 1: Combinación 1-2/);
  expect(within(combo).getByText("BOX-GOL-001")).toBeInTheDocument();
  expect(within(combo).getByText("Golpe recto")).toBeInTheDocument();
  expect(saveBar()).not.toBeInTheDocument();
});

it("al editar aparece la barra y «Guardar día» guarda con un solo PUT", async () => {
  const { user, plansEditor } = setup();
  await ready();

  const title = screen.getByLabelText("Título del día");
  await user.clear(title);
  await user.type(title, "Defensa");
  expect(saveBar()).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Guardar día" }));

  expect(await screen.findByText("Día guardado")).toBeInTheDocument();
  expect(plansEditor.callsTo("saveDayContent")).toHaveLength(1);
  const [dayId, content] = plansEditor.callsTo("saveDayContent")[0]!;
  expect(dayId).toBe(DAY_ID);
  expect(content).toMatchObject({ title: "Defensa", durationMin: 50 });
  expect(await screen.findByRole("heading", { level: 1, name: "Defensa" })).toBeInTheDocument();
  await waitFor(() => expect(saveBar()).not.toBeInTheDocument());
});

it("agrega un bloque y un ejercicio, cambia el tipo y lo guarda en orden", async () => {
  const { user, plansEditor } = setup();
  await ready();

  await user.click(screen.getByRole("button", { name: "Agregar bloque" }));
  const added = blockRegion(/^Bloque 3 · /);
  await user.click(within(added).getByRole("combobox", { name: "Tipo" }));
  await user.click(await screen.findByRole("option", { name: "Vuelta a la calma" }));
  await user.click(
    within(blockRegion(/^Bloque 3 · Vuelta a la calma/)).getByRole("button", {
      name: "Agregar ejercicio a «Vuelta a la calma»",
    }),
  );
  await user.type(
    within(exerciseItem(/^Ejercicio 1: ejercicio 1/)).getByLabelText("Nombre"),
    "Estiramientos",
  );
  await user.click(screen.getByRole("button", { name: "Guardar día" }));

  await screen.findByText("Día guardado");
  const [, content] = plansEditor.callsTo("saveDayContent")[0]! as [
    string,
    { blocks: { type: string; exercises: { name: string }[] }[] },
  ];
  expect(content.blocks.map((block) => block.type)).toEqual(["warmup", "main", "cooldown"]);
  expect(content.blocks[2]!.exercises.map((e) => e.name)).toEqual(["Estiramientos"]);
});

it("mueve bloques con ↑↓; el primero no sube y el último no baja", async () => {
  const { user } = setup();
  await ready();

  expect(
    screen.getByRole("button", { name: "Mover el bloque «Calentamiento» arriba" }),
  ).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Mover el bloque «Trabajo principal» abajo" }),
  ).toBeDisabled();

  await user.click(
    screen.getByRole("button", { name: "Mover el bloque «Trabajo principal» arriba" }),
  );

  expect(blockRegion(/^Bloque 1 · Trabajo principal/)).toBeInTheDocument();
  expect(blockRegion(/^Bloque 2 · Calentamiento/)).toBeInTheDocument();
  expect(saveBar()).toBeInTheDocument();
});

it("borrar un ejercicio no pide confirmación y «Deshacer» lo devuelve", async () => {
  const { user } = setup();
  await ready();

  await user.click(screen.getByRole("button", { name: "Borrar «Combinación 1-2»" }));

  expect(screen.queryByRole("listitem", { name: /Combinación 1-2/ })).not.toBeInTheDocument();
  expect(await screen.findByText("Ejercicio «Combinación 1-2» borrado")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Deshacer" }));

  expect(exerciseItem(/^Ejercicio 1: Combinación 1-2/)).toBeInTheDocument();
  // Volvió a quedar igual que lo guardado.
  expect(saveBar()).not.toBeInTheDocument();
});

it("agrega y quita videos por ID; avisa si el ID no tiene la forma", async () => {
  const { user } = setup();
  await ready();
  const movilidad = exerciseItem(/Movilidad articular general/);
  const input = within(movilidad).getByLabelText(/ID del video/);

  await user.type(input, "golpe{Enter}");
  expect(within(movilidad).getByText("El ID tiene la forma BOX-GOL-001.")).toBeInTheDocument();
  expect(input).toHaveAttribute("aria-invalid", "true");

  await user.clear(input);
  await user.type(input, "box-gol-002");
  await user.click(
    within(movilidad).getByRole("button", {
      name: "Agregar video a «Movilidad articular general»",
    }),
  );
  expect(within(movilidad).getByText("BOX-GOL-002")).toBeInTheDocument();
  expect(input).toHaveValue("");

  await user.click(
    within(movilidad).getByRole("button", {
      name: "Quitar BOX-GOL-002 de «Movilidad articular general»",
    }),
  );
  expect(within(movilidad).queryByText("BOX-GOL-002")).not.toBeInTheDocument();
});

describe("buscador de videos", () => {
  async function openPicker(user: ReturnType<typeof userEvent.setup>) {
    const movilidad = exerciseItem(/Movilidad articular general/);
    await user.click(
      within(movilidad).getByRole("button", {
        name: "Buscar video para «Movilidad articular general»",
      }),
    );
    return screen.findByRole("dialog", { name: "Agregar video" });
  }

  it("arranca con el deporte del plan, busca por título y deja cambiar de deporte", async () => {
    const { user, plansEditor } = setup();
    await ready();

    const dialog = await openPicker(user);

    expect(within(dialog).getByRole("button", { name: "Boxeo" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(await within(dialog).findByRole("option", { name: /BOX-GOL-001/ })).toBeVisible();
    expect(within(dialog).queryByRole("option", { name: /CAL-FUN-001/ })).not.toBeInTheDocument();
    expect(within(dialog).getByRole("option", { name: /BOX-GOL-003/ })).toHaveTextContent(
      "Procesando",
    );

    await user.type(within(dialog).getByRole("combobox", { name: /Buscar video/ }), "gancho");
    await waitFor(() =>
      expect(
        within(dialog)
          .getAllByRole("option")
          .map((o) => o.textContent),
      ).toEqual([expect.stringContaining("BOX-GOL-003")]),
    );

    await user.clear(within(dialog).getByRole("combobox", { name: /Buscar video/ }));
    await user.click(within(dialog).getByRole("button", { name: "Todos" }));
    expect(await within(dialog).findByRole("option", { name: /CAL-FUN-001/ })).toBeVisible();
    expect(plansEditor.callsTo("searchVideos")).toContainEqual([{ q: "gancho", sport: "BOX" }]);
    expect(plansEditor.callsTo("searchVideos")).toContainEqual([{ q: "", sport: null }]);
  });

  it("elegir un video lo agrega con su título, cierra y se guarda", async () => {
    const { user, plansEditor } = setup();
    await ready();
    const dialog = await openPicker(user);
    await user.click(within(dialog).getByRole("button", { name: "Todos" }));
    await user.type(within(dialog).getByRole("combobox", { name: /Buscar video/ }), "gen-mov");
    await waitFor(() => expect(within(dialog).getAllByRole("option")).toHaveLength(1));

    await user.click(within(dialog).getByRole("option", { name: /GEN-MOV-001/ }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const movilidad = exerciseItem(/Movilidad articular general/);
    await waitFor(() =>
      expect(within(movilidad).getByRole("button", { name: /^Buscar video para/ })).toHaveFocus(),
    );
    expect(within(movilidad).getByText("GEN-MOV-001")).toBeInTheDocument();
    expect(within(movilidad).getByText("Movilidad general")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Guardar día" }));
    await screen.findByText("Día guardado");
    const [, content] = plansEditor.callsTo("saveDayContent")[0]! as [
      string,
      { blocks: { exercises: { videoIds: string[] }[] }[] },
    ];
    expect(content.blocks[0]!.exercises[0]!.videoIds).toEqual(["GEN-MOV-001"]);
  });

  it("los videos que el ejercicio ya tiene salen marcados y no se eligen otra vez", async () => {
    const { user } = setup();
    await ready();
    const combo = exerciseItem(/Combinación 1-2/);
    await user.click(
      within(combo).getByRole("button", { name: "Buscar video para «Combinación 1-2»" }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Agregar video" });

    const option = await within(dialog).findByRole("option", { name: /BOX-GOL-001/ });
    expect(option).toHaveAttribute("aria-disabled", "true");
    expect(option).toHaveTextContent("Agregado");
  });

  it("se usa con el teclado: ↓ y Enter eligen", async () => {
    const { user } = setup();
    await ready();
    const dialog = await openPicker(user);
    await user.click(within(dialog).getByRole("button", { name: "Todos" }));
    const input = within(dialog).getByRole("combobox", { name: /Buscar video/ });
    await user.type(input, "cal-fun");
    // Llegan los resultados de esta búsqueda (no los de «Todos»).
    await waitFor(() => expect(within(dialog).getAllByRole("option")).toHaveLength(1));

    await user.keyboard("{ArrowDown}{Enter}");

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(
      within(exerciseItem(/Movilidad articular general/)).getByText("CAL-FUN-001"),
    ).toBeInTheDocument();
  });

  it("mientras la búsqueda no llega, lo de antes no se puede elegir", async () => {
    const { user } = setup();
    await ready();
    const dialog = await openPicker(user);
    await within(dialog).findByRole("option", { name: /BOX-GOL-001/ });

    await user.type(within(dialog).getByRole("combobox", { name: /Buscar video/ }), "BOX-GOL-002");
    await user.keyboard("{Enter}");

    expect(screen.getByRole("dialog", { name: "Agregar video" })).toBeInTheDocument();
    expect(within(dialog).getByRole("option", { name: /BOX-GOL-001/ })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await waitFor(() => expect(within(dialog).getAllByRole("option")).toHaveLength(1));
    await user.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(
      within(exerciseItem(/Movilidad articular general/)).getByText("BOX-GOL-002"),
    ).toBeInTheDocument();
  });

  it("si el video elegido llena el ejercicio, el foco va al aviso del máximo", async () => {
    const tree = samplePlanTree();
    tree.levels[0]!.weeks[0]!.days[0]!.blocks[0]!.exercises[0]!.videoIds = Array.from(
      { length: 9 },
      (_, i) => `BOX-GOL-${String(i + 101)}`,
    );
    const { user } = setup(new FakePlansEditorRepository({ trees: { [PLAN_ID]: tree } }));
    await ready();
    const dialog = await openPicker(user);

    await user.click(await within(dialog).findByRole("option", { name: /BOX-GOL-001/ }));

    const notice = await within(exerciseItem(/Movilidad articular general/)).findByText(
      "Máximo 10 videos por ejercicio.",
    );
    await waitFor(() => expect(notice).toHaveFocus());
  });

  it("si los deportes no cargan, la ficha del deporte del plan sigue marcada", async () => {
    const { user } = setup(
      new FakePlansEditorRepository({ errors: { sports: [new AppError("FORBIDDEN", 403)] } }),
    );
    await ready();
    const dialog = await openPicker(user);

    expect(within(dialog).getByRole("button", { name: "BOX" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("si la búsqueda falla, lo dice y deja reintentar", async () => {
    const { user, plansEditor } = setup(
      new FakePlansEditorRepository({
        errors: { searchVideos: [new AppError("FORBIDDEN", 403)] },
      }),
    );
    await ready();
    const dialog = await openPicker(user);

    expect(await within(dialog).findByText("Algo salió mal. Intenta de nuevo.")).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Reintentar" }));

    expect(await within(dialog).findByRole("option", { name: /BOX-GOL-001/ })).toBeVisible();
    expect(plansEditor.callsTo("searchVideos")).toHaveLength(2);
  });
});

it("con errores no llama a la API: los marca y lleva el foco al primero", async () => {
  const { user, plansEditor } = setup();
  await ready();

  await user.clear(screen.getByLabelText("Duración (min)"));
  await user.clear(within(exerciseItem(/Combinación 1-2/)).getByLabelText("Nombre"));
  await user.click(screen.getByRole("button", { name: "Guardar día" }));

  expect(screen.getByText("Escribe la duración en minutos.")).toBeInTheDocument();
  expect(screen.getByText("Escribe el nombre del ejercicio.")).toBeInTheDocument();
  await waitFor(() => expect(screen.getByLabelText("Duración (min)")).toHaveFocus());
  expect(plansEditor.callsTo("saveDayContent")).toEqual([]);
});

it("UNKNOWN_VIDEO_IDS marca el ejercicio con el video que no existe", async () => {
  const { user, plansEditor } = setup(
    new FakePlansEditorRepository({ libraryIds: ["BOX-GOL-001", "BOX-GOL-002"] }),
  );
  await ready();
  const movilidad = exerciseItem(/Movilidad articular general/);
  await user.type(within(movilidad).getByLabelText(/ID del video/), "BOX-ZZZ-999{Enter}");

  await user.click(screen.getByRole("button", { name: "Guardar día" }));

  expect(await within(movilidad).findByText(/BOX-ZZZ-999/, { selector: "p" })).toBeInTheDocument();
  expect(within(saveBar()!).getByText(/BOX-ZZZ-999/)).toBeInTheDocument();
  await waitFor(() => expect(within(movilidad).getByLabelText(/ID del video/)).toHaveFocus());
  expect(plansEditor.callsTo("saveDayContent")).toHaveLength(1);
});

it("si el guardado falla, el error va junto al botón y los cambios siguen", async () => {
  const { user } = setup(
    new FakePlansEditorRepository({
      errors: { saveDayContent: [new AppError("INVALID_ROUTINE", 422)] },
    }),
  );
  await ready();
  await user.type(screen.getByLabelText("Título del día"), "!");

  await user.click(screen.getByRole("button", { name: "Guardar día" }));

  expect(await within(saveBar()!).findByText(/pasa los topes permitidos/)).toBeInTheDocument();
  expect(screen.getByLabelText("Título del día")).toHaveValue("Guardia y recto!");
});

it("lo que se edita mientras se guarda no se pierde", async () => {
  const plansEditor = new FakePlansEditorRepository();
  const original = plansEditor.saveDayContent.bind(plansEditor);
  let finish: () => void = () => undefined;
  jest.spyOn(plansEditor, "saveDayContent").mockImplementation(
    (...args) =>
      new Promise((resolve, reject) => {
        finish = () => original(...args).then(resolve, reject);
      }),
  );
  const { user } = setup(plansEditor);
  await ready();
  const title = screen.getByLabelText("Título del día");
  await user.type(title, "!");
  await user.click(screen.getByRole("button", { name: "Guardar día" }));
  await screen.findByRole("button", { name: /Guardando/ });

  await user.type(title, "?");
  finish();

  expect(await screen.findByRole("heading", { level: 1, name: "Guardia y recto!" })).toBeVisible();
  expect(title).toHaveValue("Guardia y recto!?");
  expect(saveBar()).toBeInTheDocument();
});

it("el error del guardado se va al seguir editando", async () => {
  const { user } = setup(
    new FakePlansEditorRepository({
      errors: { saveDayContent: [new AppError("INVALID_ROUTINE", 422)] },
    }),
  );
  await ready();
  await user.type(screen.getByLabelText("Título del día"), "!");
  await user.click(screen.getByRole("button", { name: "Guardar día" }));
  expect(await within(saveBar()!).findByText(/pasa los topes permitidos/)).toBeInTheDocument();

  await user.type(screen.getByLabelText("Título del día"), "?");

  expect(within(saveBar()!).queryByText(/pasa los topes permitidos/)).not.toBeInTheDocument();
});

it("al guardar, un ID de video escrito a medias sigue en su campo", async () => {
  const { user } = setup();
  await ready();
  await user.type(screen.getByLabelText("Título del día"), "!");
  const input = within(exerciseItem(/Movilidad articular general/)).getByLabelText(/ID del video/);
  await user.type(input, "BOX-GOL-00");

  await user.click(screen.getByRole("button", { name: "Guardar día" }));
  await screen.findByText("Día guardado");

  expect(
    within(exerciseItem(/Movilidad articular general/)).getByLabelText(/ID del video/),
  ).toHaveValue("BOX-GOL-00");
});

it("salir con cambios sin guardar pide confirmación", async () => {
  const { user } = setup();
  await ready();
  await user.type(screen.getByLabelText("Título del día"), "!");

  await user.click(screen.getByRole("link", { name: /Boxeo/ }));

  const dialog = await screen.findByRole("alertdialog", { name: "¿Salir sin guardar?" });
  await user.click(within(dialog).getByRole("button", { name: "Seguir editando" }));
  expect(mockRouter.push).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Título del día")).toHaveValue("Guardia y recto!");

  await user.click(screen.getByRole("link", { name: /Boxeo/ }));
  await user.click(await screen.findByRole("button", { name: "Salir sin guardar" }));
  expect(mockRouter.push).toHaveBeenCalledWith(`/admin/planes/${PLAN_ID}`);
});

it("un día que ya no está en el plan muestra el aviso con el camino de vuelta", async () => {
  setup(new FakePlansEditorRepository(), "otro-dia");

  expect(await screen.findByText("Este día ya no existe")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Volver al plan" })).toHaveAttribute(
    "href",
    `/admin/planes/${PLAN_ID}`,
  );
});

describe("importar desde texto", () => {
  async function openImport() {
    const ctx = setup();
    await ready();
    await ctx.user.click(screen.getByRole("button", { name: "Importar desde texto" }));
    const dialog = await screen.findByRole("dialog", { name: "Importar desde texto" });
    return { ...ctx, dialog };
  }

  it("pide el texto antes de leerlo, sin llamar a la API", async () => {
    const { user, plansEditor, dialog } = await openImport();

    await user.click(within(dialog).getByRole("button", { name: "Ver vista previa" }));

    expect(within(dialog).getByLabelText("Texto de la rutina")).toHaveAccessibleDescription(
      "Pega el texto de la rutina.",
    );
    expect(plansEditor.callsTo("parseRoutine")).toEqual([]);
    expect(within(dialog).getByRole("button", { name: "Cargar en el editor" })).toBeDisabled();
  });

  it("muestra la vista previa con los avisos y carga el día elegido sin guardarlo", async () => {
    const { user, plansEditor, dialog } = await openImport();

    await user.type(within(dialog).getByLabelText("Texto de la rutina"), "SEMANA 1");
    await user.click(within(dialog).getByRole("button", { name: "Ver vista previa" }));

    expect(await within(dialog).findByText("Boxeo · Básico · 2 días")).toBeInTheDocument();
    expect(plansEditor.callsTo("parseRoutine")).toEqual([["SEMANA 1"]]);
    expect(within(dialog).getByText("Videos que no existen en la biblioteca")).toBeInTheDocument();
    expect(within(dialog).getByText("1 línea no encajó en la plantilla")).toBeInTheDocument();
    expect(within(dialog).getByText("Línea 7:")).toBeInTheDocument();
    // Se propone el mismo día que se edita (semana 1, día 1).
    expect(within(dialog).getByText("Lunes")).toBeInTheDocument();
    expect(within(dialog).getByText("45 min · 2 ejercicios")).toBeInTheDocument();
    expect(within(dialog).getByText("(no existe)")).toBeInTheDocument();
    expect(within(dialog).getByText("3 rondas · 1 min · descanso 30 s")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Cargar en el editor" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Título del día")).toHaveValue("Lunes");
    expect(screen.getByLabelText("Duración (min)")).toHaveValue("45");
    expect(blockRegion(/^Bloque 1 · Calentamiento \(10 min\)/)).toBeInTheDocument();
    expect(exerciseItem(/^Ejercicio 1: Saltar lazo/)).toBeInTheDocument();
    expect(saveBar()).toBeInTheDocument();
    expect(plansEditor.callsTo("saveDayContent")).toEqual([]);
    expect(
      await screen.findByText("Rutina cargada. Revísala y toca «Guardar día»."),
    ).toBeInTheDocument();
  });

  it("otro día del texto: sin minutos se queda la duración, y «Deshacer» vuelve a lo de antes", async () => {
    const { user, dialog } = await openImport();

    await user.type(within(dialog).getByLabelText("Texto de la rutina"), "x");
    await user.click(within(dialog).getByRole("button", { name: "Ver vista previa" }));
    await user.click(await within(dialog).findByRole("combobox", { name: "Día que se carga" }));
    await user.click(screen.getByRole("option", { name: "Semana 1 · Día 2 · Miércoles" }));
    expect(
      within(dialog).getByText(/Sin minutos en el texto: se queda la duración actual del día\./),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Cargar en el editor" }));

    expect(screen.getByLabelText("Título del día")).toHaveValue("Miércoles");
    expect(screen.getByLabelText("Duración (min)")).toHaveValue("50");

    await user.click(await screen.findByRole("button", { name: "Deshacer" }));

    expect(screen.getByLabelText("Título del día")).toHaveValue("Guardia y recto");
    expect(blockRegion(/^Bloque 2 · Trabajo principal/)).toBeInTheDocument();
    expect(saveBar()).not.toBeInTheDocument();
  });

  it("«Deshacer» no pisa lo que se editó después de cargar", async () => {
    const { user, dialog } = await openImport();

    await user.type(within(dialog).getByLabelText("Texto de la rutina"), "x");
    await user.click(within(dialog).getByRole("button", { name: "Ver vista previa" }));
    await user.click(await within(dialog).findByRole("button", { name: "Cargar en el editor" }));
    await user.type(screen.getByLabelText("Título del día"), " suave");
    await user.click(await screen.findByRole("button", { name: "Deshacer" }));

    expect(
      await screen.findByText("No se pudo deshacer: ya editaste la rutina cargada."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Título del día")).toHaveValue("Lunes suave");
  });

  it("cambiar el texto borra la vista previa; un error de la API se muestra en ella", async () => {
    const plansEditor = new FakePlansEditorRepository({
      errors: { parseRoutine: [undefined, new AppError("NETWORK_ERROR", 0)] },
    });
    const { user } = setup(plansEditor);
    await ready();
    await user.click(screen.getByRole("button", { name: "Importar desde texto" }));
    const dialog = await screen.findByRole("dialog");
    const text = within(dialog).getByLabelText("Texto de la rutina");

    await user.type(text, "x");
    await user.click(within(dialog).getByRole("button", { name: "Ver vista previa" }));
    await within(dialog).findByText("Boxeo · Básico · 2 días");
    await user.type(text, "y");

    expect(within(dialog).queryByText("Boxeo · Básico · 2 días")).not.toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Cargar en el editor" })).toBeDisabled();

    await user.click(within(dialog).getByRole("button", { name: "Ver vista previa" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Revisa tu conexión e intenta de nuevo.",
    );
  });
});
