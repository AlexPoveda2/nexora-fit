import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

import { AppError } from "@/shared/domain/errors";
import { Toaster } from "@/shared/ui/sonner";
import {
  BASIC_ID,
  DAY_ID,
  FakePlansEditorRepository,
  PLAN_ID,
  samplePlanTree,
} from "@/test/fakes/fake-plans-editor-repository";
import { mockRouter } from "@/test/next-navigation";
import { renderWithContainer } from "@/test/render";

import { PlanEditorView } from "./plan-editor-view";

// Radix Select usa APIs de puntero y scroll que jsdom no trae.
beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => undefined;
  Element.prototype.setPointerCapture ??= () => undefined;
  Element.prototype.scrollIntoView ??= () => undefined;
});
afterEach(() => toast.dismiss());

async function setup(plansEditor = new FakePlansEditorRepository()) {
  const user = userEvent.setup();
  renderWithContainer(
    <>
      <PlanEditorView id={PLAN_ID} />
      <Toaster />
    </>,
    { plansEditor },
  );
  await user.click(await screen.findByRole("tab", { name: "Página pública" }));
  return { user, plansEditor };
}

const dataForm = () => screen.getByRole("region", { name: "Datos públicos" }) as HTMLElement;
const saveData = () => screen.getByRole("button", { name: "Guardar datos públicos" });

it("muestra los datos guardados; sin cambios no se puede guardar", async () => {
  await setup();

  expect(screen.getByLabelText("Nombre")).toHaveValue("Boxeo");
  expect(screen.getByLabelText("Equipo (opcional)")).toHaveValue("Guantes\nVendas");
  expect(within(dataForm()).getByText("BOX-GOL-001")).toBeInTheDocument();
  expect(within(dataForm()).getByText("Golpe recto")).toBeInTheDocument();
  expect(screen.getByRole("checkbox", { name: /Publicado/ })).toBeChecked();
  expect(saveData()).toBeDisabled();
});

it("guarda solo lo que cambió con un PATCH", async () => {
  const { user, plansEditor } = await setup();

  await user.type(screen.getByLabelText("Para quién es (opcional)"), "\nQuieres mejorar tu cardio");
  await user.click(screen.getByRole("checkbox", { name: /Publicado/ }));
  expect(screen.getByText("Cambios sin guardar.")).toBeInTheDocument();
  await user.click(saveData());

  expect(await screen.findByText("Datos públicos guardados")).toBeInTheDocument();
  expect(plansEditor.callsTo("updatePlan")).toEqual([
    [PLAN_ID, { audience: ["Nunca has boxeado", "Quieres mejorar tu cardio"], published: false }],
  ]);
  // El encabezado se entera: ahora dice «Sin publicar».
  expect(screen.getByText("Sin publicar")).toBeInTheDocument();
  await waitFor(() => expect(saveData()).toBeDisabled());
});

it("con errores no llama a la API: los marca y lleva el foco al primero", async () => {
  const { user, plansEditor } = await setup();

  await user.clear(screen.getByLabelText("Nombre"));
  await user.type(screen.getByLabelText("Foto (opcional)"), "/plans/boxeo.jpg");
  await user.click(saveData());

  expect(screen.getByText("Escribe el nombre del plan.")).toBeInTheDocument();
  expect(screen.getByText(/Es una ruta del bucket/)).toBeInTheDocument();
  await waitFor(() => expect(screen.getByLabelText("Nombre")).toHaveFocus());
  expect(plansEditor.callsTo("updatePlan")).toEqual([]);
});

it("la muestra gratis se elige entre los videos listos y se puede quitar", async () => {
  const { user, plansEditor } = await setup();

  await user.click(screen.getByRole("button", { name: "Cambiar muestra" }));
  const dialog = await screen.findByRole("dialog", { name: "Elegir muestra gratis" });
  expect(await within(dialog).findByRole("option", { name: /BOX-GOL-001/ })).toHaveTextContent(
    "Es la muestra",
  );
  // «Procesando»: la API la rechazaría.
  expect(within(dialog).getByRole("option", { name: /BOX-GOL-003/ })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await user.click(within(dialog).getByRole("option", { name: /BOX-GOL-002/ }));

  expect(within(dataForm()).getByText("Golpe cruzado")).toBeInTheDocument();
  await user.click(saveData());
  await screen.findByText("Datos públicos guardados");
  expect(plansEditor.callsTo("updatePlan")).toEqual([[PLAN_ID, { sampleVideoId: "BOX-GOL-002" }]]);

  await user.click(screen.getByRole("button", { name: "Quitar muestra" }));
  expect(within(dataForm()).getByText("Sin muestra gratis.")).toBeInTheDocument();
  await user.click(saveData());
  await waitFor(() => expect(plansEditor.callsTo("updatePlan")).toHaveLength(2));
  expect(plansEditor.callsTo("updatePlan")[1]).toEqual([PLAN_ID, { sampleVideoId: null }]);
});

it("el día de ejemplo se elige entre los días del plan", async () => {
  const { user, plansEditor } = await setup();

  await user.click(screen.getByRole("combobox", { name: "Día de ejemplo (opcional)" }));
  await user.click(await screen.findByRole("option", { name: "Sin día de ejemplo" }));
  await user.click(saveData());

  await screen.findByText("Datos públicos guardados");
  expect(plansEditor.callsTo("updatePlan")).toEqual([[PLAN_ID, { sampleDayId: null }]]);

  await user.click(screen.getByRole("combobox", { name: "Día de ejemplo (opcional)" }));
  await user.click(
    await screen.findByRole("option", { name: "Básico · Semana 1 · Día 1: Guardia y recto" }),
  );
  await user.click(saveData());
  await waitFor(() =>
    expect(plansEditor.callsTo("updatePlan")[1]).toEqual([PLAN_ID, { sampleDayId: DAY_ID }]),
  );
});

it("un error de la API sale junto al botón y lo escrito sigue", async () => {
  const { user } = await setup(
    new FakePlansEditorRepository({ errors: { updatePlan: [new AppError("INVALID_PLAN", 422)] } }),
  );

  await user.type(screen.getByLabelText("Frase (opcional)"), "!");
  await user.click(saveData());

  expect(await screen.findByText(/la muestra gratis no está lista/)).toBeVisible();
  expect(screen.getByLabelText("Frase (opcional)")).toHaveValue("Aprende a boxear desde cero.!");
});

describe("resumen de los niveles", () => {
  const basic = () => screen.getByRole("form", { name: "Básico" });

  it("guarda los números del nivel", async () => {
    const { user, plansEditor } = await setup();

    const weeks = within(basic()).getByLabelText("Semanas");
    await user.clear(weeks);
    await user.type(weeks, "6");
    await user.click(within(basic()).getByRole("button", { name: "Guardar nivel Básico" }));

    expect(await screen.findByText("Nivel Básico guardado")).toBeInTheDocument();
    expect(plansEditor.callsTo("updateLevel")).toEqual([[BASIC_ID, { weeksCount: 6 }]]);
    // El árbol de «Rutinas» también muestra el resumen nuevo.
    expect(screen.getByText(/Público: 6 semanas · 3 días · 50 min/)).toBeInTheDocument();
  });

  it("valida los rangos antes de mandar", async () => {
    const { user, plansEditor } = await setup();

    const days = within(basic()).getByLabelText("Días por semana");
    await user.clear(days);
    await user.type(days, "8");
    await user.click(within(basic()).getByRole("button", { name: "Guardar nivel Básico" }));

    expect(within(basic()).getByText("Un número entero de 0 a 7.")).toBeInTheDocument();
    await waitFor(() => expect(days).toHaveFocus());
    expect(plansEditor.callsTo("updateLevel")).toEqual([]);
  });
});

describe("videos extra", () => {
  const extra = () => screen.getByRole("region", { name: "Videos extra" });

  it("agregar y quitar guarda al momento la lista completa", async () => {
    const { user, plansEditor } = await setup();
    expect(within(extra()).getByText("Sin videos extra.")).toBeInTheDocument();

    await user.click(within(extra()).getByRole("button", { name: "Agregar video extra" }));
    const dialog = await screen.findByRole("dialog", { name: "Agregar video extra" });
    await user.click(within(dialog).getByRole("button", { name: "Todos" }));
    await user.click(await within(dialog).findByRole("option", { name: /GEN-MOV-001/ }));

    expect(await within(extra()).findByText("GEN-MOV-001")).toBeInTheDocument();
    expect(within(extra()).getByText("Movilidad general")).toBeInTheDocument();
    expect(plansEditor.callsTo("setExtraVideos")).toEqual([[PLAN_ID, ["GEN-MOV-001"]]]);

    await user.click(
      within(extra()).getByRole("button", { name: "Quitar GEN-MOV-001 de los videos extra" }),
    );
    expect(await within(extra()).findByText("Sin videos extra.")).toBeInTheDocument();
    expect(plansEditor.callsTo("setExtraVideos")[1]).toEqual([PLAN_ID, []]);
  });

  it("si falla, lo dice junto al botón", async () => {
    const tree = samplePlanTree({ extraVideoIds: ["BOX-GOL-002"] });
    const { user } = await setup(
      new FakePlansEditorRepository({
        trees: { [PLAN_ID]: tree },
        errors: { setExtraVideos: [new AppError("FORBIDDEN", 403)] },
      }),
    );

    await user.click(
      within(extra()).getByRole("button", { name: "Quitar BOX-GOL-002 de los videos extra" }),
    );

    expect(await within(extra()).findByText("Algo salió mal. Intenta de nuevo.")).toBeVisible();
    expect(within(extra()).getByText("BOX-GOL-002")).toBeInTheDocument();
  });
});

it("cambiar de pestaña no pierde lo escrito y salir con cambios pide confirmación", async () => {
  const { user } = await setup();
  await user.type(screen.getByLabelText("Frase (opcional)"), "!");

  await user.click(screen.getByRole("tab", { name: "Rutinas" }));
  await user.click(screen.getByRole("tab", { name: "Página pública" }));
  expect(screen.getByLabelText("Frase (opcional)")).toHaveValue("Aprende a boxear desde cero.!");

  await user.click(screen.getByRole("link", { name: /Planes/ }));
  await user.click(await screen.findByRole("button", { name: "Salir sin guardar" }));
  expect(mockRouter.push).toHaveBeenCalledWith("/admin/planes");
});

it("si en «Rutinas» se borra el día de ejemplo, el formulario se pone al día", async () => {
  const { user } = await setup();
  expect(screen.getByRole("combobox", { name: "Día de ejemplo (opcional)" })).toHaveTextContent(
    "Guardia y recto",
  );

  await user.click(screen.getByRole("tab", { name: "Rutinas" }));
  await user.click(screen.getByRole("button", { name: /^Semana 1/ }));
  await user.click(screen.getByRole("button", { name: "Borrar el día 1" }));
  await user.click(await screen.findByRole("button", { name: "Borrar día" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  await user.click(screen.getByRole("tab", { name: "Página pública" }));

  expect(screen.getByRole("combobox", { name: "Día de ejemplo (opcional)" })).toHaveTextContent(
    "Sin día de ejemplo",
  );
  expect(saveData()).toBeDisabled();
});

it("con cambios sin guardar, borrar el día de ejemplo en «Rutinas» lo suelta del formulario", async () => {
  const { user, plansEditor } = await setup();
  await user.type(screen.getByLabelText("Frase (opcional)"), "!");

  await user.click(screen.getByRole("tab", { name: "Rutinas" }));
  await user.click(screen.getByRole("button", { name: /^Semana 1/ }));
  await user.click(screen.getByRole("button", { name: "Borrar el día 1" }));
  await user.click(await screen.findByRole("button", { name: "Borrar día" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  await user.click(screen.getByRole("tab", { name: "Página pública" }));
  await user.click(saveData());

  await screen.findByText("Datos públicos guardados");
  expect(plansEditor.callsTo("updatePlan")).toEqual([
    [PLAN_ID, { tagline: "Aprende a boxear desde cero.!" }],
  ]);
});
