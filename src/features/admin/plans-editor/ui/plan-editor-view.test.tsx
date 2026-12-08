import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import {
  DAY_ID,
  FakePlansEditorRepository,
  PLAN_ID,
  sampleDay,
  samplePlanTree,
  WEEK_ID,
} from "@/test/fakes/fake-plans-editor-repository";
import { renderWithContainer } from "@/test/render";

import { PlanEditorView } from "./plan-editor-view";

function setup(plansEditor = new FakePlansEditorRepository(), id = PLAN_ID) {
  const user = userEvent.setup();
  renderWithContainer(<PlanEditorView id={id} />, { plansEditor });
  return { user, plansEditor };
}

/** Abre la semana N del nivel abierto (el básico) y devuelve su región. */
async function openWeek(user: ReturnType<typeof userEvent.setup>, number = 1) {
  await user.click(await screen.findByRole("button", { name: new RegExp(`^Semana ${number}`) }));
  return screen.getByRole("region", { name: new RegExp(`^Semana ${number}`) });
}

it("muestra el plan con sus niveles; el básico abierto y sus semanas cerradas", async () => {
  setup();

  expect(await screen.findByRole("heading", { level: 1, name: "Boxeo" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^Básico/ })).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("button", { name: /^Intermedio/ })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  expect(screen.getByText(/1 semana cargada · Público: 4 semanas · 3 días · 50 min/)).toBeVisible();
  expect(screen.getByRole("button", { name: "Semana 1 · 1 día" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
});

it("lista los días de la semana con su resumen y marca el día de ejemplo", async () => {
  const { user } = setup();

  const week = await openWeek(user);

  expect(within(week).getByText("Guardia y recto")).toBeInTheDocument();
  expect(within(week).getByText("Día 1 · 2 bloques · 2 ejercicios · 50 min")).toBeInTheDocument();
  expect(within(week).getByText("Día de ejemplo")).toBeInTheDocument();
  // Uno solo: no se puede mover ni arriba ni abajo.
  expect(within(week).getByRole("button", { name: "Mover el día 1 arriba" })).toBeDisabled();
  expect(within(week).getByRole("button", { name: "Mover el día 1 abajo" })).toBeDisabled();
});

it("agrega una semana vacía al final del nivel y la deja abierta", async () => {
  const { user, plansEditor } = setup();
  await screen.findByRole("heading", { level: 1 });

  const basic = screen.getByRole("region", { name: /^Básico/ });
  await user.click(within(basic).getByRole("button", { name: "Agregar semana" }));

  const week2 = await screen.findByRole("button", { name: "Semana 2 · Sin días" });
  expect(week2).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByText("Esta semana todavía no tiene días.")).toBeVisible();
  expect(plansEditor.callsTo("addWeek")).toEqual([[samplePlanTree().levels[0]!.id, undefined]]);
});

it("duplica una semana con copy_from", async () => {
  const { user, plansEditor } = setup();

  const week = await openWeek(user);
  await user.click(within(week).getByRole("button", { name: "Duplicar semana 1" }));

  expect(await screen.findByRole("button", { name: "Semana 2 · 1 día" })).toBeInTheDocument();
  expect(plansEditor.callsTo("addWeek")[0]).toEqual([samplePlanTree().levels[0]!.id, WEEK_ID]);
});

it("agrega y duplica días; el nuevo va al final", async () => {
  const { user, plansEditor } = setup();
  const week = await openWeek(user);

  await user.click(within(week).getByRole("button", { name: "Agregar día a la semana 1" }));
  expect(await within(week).findByText("Día 2")).toBeInTheDocument();
  expect(within(week).getByText("Día 2 · Sin bloques · 50 min")).toBeInTheDocument();

  await user.click(within(week).getByRole("button", { name: "Duplicar el día 1" }));
  expect(await within(week).findByText("Día 3 · 2 bloques · 2 ejercicios · 50 min")).toBeVisible();
  expect(plansEditor.callsTo("addDay")).toEqual([
    [WEEK_ID, undefined],
    [WEEK_ID, DAY_ID],
  ]);
});

it("mueve un día con ↑↓ (PATCH number) y se pinta el orden que devuelve la API", async () => {
  const tree = samplePlanTree();
  tree.levels[0]!.weeks[0]!.days.push(
    sampleDay({ id: "dia-2", number: 2, title: "Defensa", blocks: [] }),
  );
  const { user, plansEditor } = setup(
    new FakePlansEditorRepository({ trees: { [PLAN_ID]: tree } }),
  );
  const week = await openWeek(user);

  await user.click(within(week).getByRole("button", { name: "Mover el día 2 arriba" }));

  await waitFor(() => {
    const titles = within(week)
      .getAllByRole("listitem")
      .map((item) => within(item).getByRole("link").querySelector("span")?.textContent);
    expect(titles).toEqual(["Defensa", "Guardia y recto"]);
  });
  expect(plansEditor.callsTo("updateDay")).toEqual([["dia-2", { number: 1 }]]);
});

it("el título del día abre su editor", async () => {
  const { user } = setup();
  const week = await openWeek(user);

  expect(within(week).getByRole("link", { name: /Guardia y recto/ })).toHaveAttribute(
    "href",
    `/admin/planes/${PLAN_ID}/dias/${DAY_ID}`,
  );
});

it("borra un día después de confirmar", async () => {
  const { user, plansEditor } = setup();
  const week = await openWeek(user);

  await user.click(within(week).getByRole("button", { name: "Borrar el día 1" }));
  const dialog = await screen.findByRole("alertdialog", {
    name: "¿Borrar el día 1 de la semana 1?",
  });
  expect(within(dialog).getByText(/Es el día de ejemplo del plan/)).toBeInTheDocument();
  await user.click(within(dialog).getByRole("button", { name: "Borrar día" }));

  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(within(week).getByText("Esta semana todavía no tiene días.")).toBeInTheDocument();
  expect(plansEditor.callsTo("removeDay")).toEqual([[DAY_ID]]);
});

it("cancelar el borrado no llama a la API", async () => {
  const { user, plansEditor } = setup();
  const week = await openWeek(user);

  await user.click(within(week).getByRole("button", { name: "Borrar la semana 1" }));
  await user.click(await screen.findByRole("button", { name: "Cancelar" }));

  expect(plansEditor.callsTo("removeWeek")).toEqual([]);
  expect(within(week).getByText("Guardia y recto")).toBeInTheDocument();
});

it("si borrar la semana falla, el diálogo sigue abierto con el error", async () => {
  const plansEditor = new FakePlansEditorRepository({
    errors: { removeWeek: [new AppError("NETWORK_ERROR", 0)] },
  });
  const { user } = setup(plansEditor);
  const week = await openWeek(user);

  await user.click(within(week).getByRole("button", { name: "Borrar la semana 1" }));
  const dialog = await screen.findByRole("alertdialog", { name: "¿Borrar la semana 1?" });
  await user.click(within(dialog).getByRole("button", { name: "Borrar semana" }));

  expect(await within(dialog).findByRole("alert")).toHaveTextContent(
    "Revisa tu conexión e intenta de nuevo.",
  );
  await user.click(within(dialog).getByRole("button", { name: "Borrar semana" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(screen.getByText("Este nivel todavía no tiene semanas.")).toBeInTheDocument();
});

it("el error de una acción sale junto al elemento que falló", async () => {
  const plansEditor = new FakePlansEditorRepository({
    errors: { addDay: [new AppError("INVALID_ROUTINE", 422)] },
  });
  const { user } = setup(plansEditor);
  const week = await openWeek(user);

  await user.click(within(week).getByRole("button", { name: "Agregar día a la semana 1" }));

  expect(await within(week).findByRole("alert")).toHaveTextContent("pasa los topes permitidos");
});

it("con 7 días no deja agregar ni duplicar días", async () => {
  const tree = samplePlanTree();
  tree.levels[0]!.weeks[0]!.days = Array.from({ length: 7 }, (_, i) =>
    sampleDay({ id: `d${i}`, number: i + 1, title: `Día ${i + 1}` }),
  );
  const { user } = setup(new FakePlansEditorRepository({ trees: { [PLAN_ID]: tree } }));
  const week = await openWeek(user);

  expect(within(week).getByRole("button", { name: "Agregar día a la semana 1" })).toBeDisabled();
  expect(within(week).getByRole("button", { name: "Duplicar el día 1" })).toBeDisabled();
  expect(within(week).getByText("La semana ya tiene 7 días, el máximo.")).toBeInTheDocument();
});

it("mientras se guarda una edición, las demás esperan", async () => {
  let release!: () => void;
  let started = 0;
  const plansEditor = new FakePlansEditorRepository();
  const addDay = plansEditor.addDay.bind(plansEditor);
  plansEditor.addDay = (...args) => {
    started += 1;
    return new Promise((resolve) => (release = () => resolve(addDay(...args))));
  };
  const { user } = setup(plansEditor);
  const week = await openWeek(user);

  const add = within(week).getByRole("button", { name: "Agregar día a la semana 1" });
  await user.click(add);

  // aria-disabled y no disabled: el botón que se usó conserva el foco del teclado.
  expect(add).toHaveFocus();
  const copy = within(week).getByRole("button", { name: "Duplicar el día 1" });
  expect(copy).toHaveAttribute("aria-disabled", "true");
  expect(screen.getByRole("button", { name: "Agregar semana" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await user.click(copy);
  expect(started).toBe(1);
  release();
  expect(await within(week).findByText("Día 2")).toBeInTheDocument();
  expect(copy).not.toHaveAttribute("aria-disabled");
});

it("al subir un día hasta el primero, el foco pasa a «abajo»", async () => {
  const tree = samplePlanTree();
  tree.levels[0]!.weeks[0]!.days.push(sampleDay({ id: "dia-2", number: 2, title: "Defensa" }));
  const { user } = setup(new FakePlansEditorRepository({ trees: { [PLAN_ID]: tree } }));
  const week = await openWeek(user);

  await user.click(within(week).getByRole("button", { name: "Mover el día 2 arriba" }));

  await waitFor(() =>
    expect(within(week).getByRole("button", { name: "Mover el día 1 abajo" })).toHaveFocus(),
  );
});

it("después de borrar un día, el foco va a «Agregar día» de su semana", async () => {
  const { user } = setup();
  const week = await openWeek(user);

  await user.click(within(week).getByRole("button", { name: "Borrar el día 1" }));
  await user.click(await screen.findByRole("button", { name: "Borrar día" }));

  await waitFor(() =>
    expect(within(week).getByRole("button", { name: "Agregar día a la semana 1" })).toHaveFocus(),
  );
});

it("cancelar un borrado no borra el error de otra acción", async () => {
  const plansEditor = new FakePlansEditorRepository({
    errors: { addDay: [new AppError("INVALID_ROUTINE", 422)] },
  });
  const { user } = setup(plansEditor);
  const week = await openWeek(user);
  await user.click(within(week).getByRole("button", { name: "Agregar día a la semana 1" }));
  expect(await within(week).findByRole("alert")).toBeInTheDocument();

  await user.click(within(week).getByRole("button", { name: "Borrar el día 1" }));
  await user.click(await screen.findByRole("button", { name: "Cancelar" }));

  expect(within(week).getByRole("alert")).toHaveTextContent("pasa los topes permitidos");
});

it("borrar una semana vacía también avisa que no se puede deshacer", async () => {
  const tree = samplePlanTree();
  tree.levels[0]!.weeks[0]!.days = [];
  const { user } = setup(new FakePlansEditorRepository({ trees: { [PLAN_ID]: tree } }));
  const week = await openWeek(user);

  await user.click(within(week).getByRole("button", { name: "Borrar la semana 1" }));

  expect(await screen.findByRole("alertdialog")).toHaveTextContent(
    "Las semanas siguientes se renumeran. No se puede deshacer.",
  );
});

it.each([
  ["no existe (404)", new AppError("NOT_FOUND", 404)],
  ["no tiene forma de id (422)", new AppError("VALIDATION_ERROR", 422)],
])("un plan que %s lo dice", async (_caso, error) => {
  setup(new FakePlansEditorRepository({ errors: { get: [error] } }));

  expect(await screen.findByText("Este plan no existe")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ver los planes" })).toHaveAttribute(
    "href",
    "/admin/planes",
  );
});

it("si el plan no carga, muestra el error y deja reintentar", async () => {
  // 403: los 4xx no se reintentan solos, el error se ve enseguida.
  const plansEditor = new FakePlansEditorRepository({
    errors: { get: [new AppError("FORBIDDEN", 403)] },
  });
  const { user } = setup(plansEditor);

  expect(await screen.findByText("Algo salió mal. Intenta de nuevo.")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(await screen.findByRole("heading", { level: 1, name: "Boxeo" })).toBeInTheDocument();
});
