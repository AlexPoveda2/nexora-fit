import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

import { AppError } from "@/shared/domain/errors";
import { Toaster } from "@/shared/ui/sonner";
import {
  FakeStudentRepository,
  sampleOverview,
  sampleQuestionnaire,
} from "@/test/fakes/fake-student-repository";
import { mockRouter } from "@/test/next-navigation";
import { renderWithContainer } from "@/test/render";

import { QuestionnaireView } from "./questionnaire-view";

// Radix Select usa APIs de puntero y scroll que jsdom no trae.
beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => undefined;
  Element.prototype.setPointerCapture ??= () => undefined;
  Element.prototype.scrollIntoView ??= () => undefined;
});
afterEach(() => toast.dismiss());

function setup(student = new FakeStudentRepository()) {
  const user = userEvent.setup();
  renderWithContainer(
    <>
      <QuestionnaireView />
      <Toaster />
    </>,
    { student },
  );
  return { user, student };
}

const submitButton = (name = "Enviar cuestionario") => screen.findByRole("button", { name });

async function fillValid(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("¿Qué quieres lograr?"), "Aprender a boxear");
  await user.click(screen.getByRole("checkbox", { name: "Boxeo" }));
  await user.click(screen.getByRole("checkbox", { name: "Running" }));
  await user.click(screen.getByRole("radio", { name: "Intermedio" }));
  await user.click(screen.getByRole("combobox", { name: /días a la semana/ }));
  await user.click(screen.getByRole("option", { name: "4 días" }));
  await user.click(screen.getByRole("checkbox", { name: "Lazo" }));
  await user.type(screen.getByLabelText("Otro equipo (opcional)"), "Step, lazo");
  await user.type(screen.getByLabelText("Edad"), "29");
}

it("sin cuestionario guardado arranca vacío, con la nota de privacidad", async () => {
  setup();

  expect(await submitButton()).toBeInTheDocument();
  expect(screen.getByLabelText("¿Qué quieres lograr?")).toHaveValue("");
  expect(screen.getByLabelText("Lesiones o molestias (opcional)")).toHaveAccessibleDescription(
    "Solo Sam ve esta información.",
  );
  expect(screen.getByRole("group", { name: "¿Qué deportes te interesan?" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Mis planes" })).toHaveAttribute("href", "/mis-planes");
});

it("valida al enviar: marca los obligatorios, enfoca el primero y no llama a la API", async () => {
  const { user, student } = setup();
  await user.click(await submitButton());

  const goal = screen.getByLabelText("¿Qué quieres lograr?");
  expect(goal).toHaveAccessibleDescription("Cuéntale a Sam qué quieres lograr.");
  expect(goal).toHaveFocus();
  expect(screen.getByText("Elige al menos un deporte.")).toBeInTheDocument();
  expect(screen.getByText("Elige tu nivel.")).toBeInTheDocument();
  expect(screen.getByText("Elige cuántos días.")).toBeInTheDocument();
  expect(screen.getByLabelText("Edad")).toHaveAccessibleDescription(
    "Escribe tu edad en números, de 13 a 100 años.",
  );
  expect(student.callsTo("saveQuestionnaire")).toEqual([]);
});

it("envía las respuestas, vuelve a «Mis planes» y actualiza su tarjeta", async () => {
  const { user, student } = setup();
  await submitButton();
  await fillValid(user);

  await user.click(await submitButton());

  await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith("/mis-planes"));
  expect(student.callsTo("saveQuestionnaire")).toEqual([
    [
      {
        goal: "Aprender a boxear",
        sports: ["BOX", "RUN"],
        level: "intermediate",
        daysAvailable: 4,
        injuries: null,
        equipment: ["Lazo", "Step"],
        age: 29,
      },
    ],
  ]);
  expect(await screen.findByText("Cuestionario enviado")).toBeInTheDocument();
  // «Mis planes» se vuelve a pedir: la tarjeta cambia a «Editar mis respuestas».
  expect((await student.overview()).directAccess?.questionnaireCompleted).toBe(true);
});

it("con respuestas guardadas llega precargado y guarda los cambios", async () => {
  const { user, student } = setup(
    new FakeStudentRepository({ questionnaire: sampleQuestionnaire }),
  );

  const save = await submitButton("Guardar cambios");
  expect(screen.getByLabelText("¿Qué quieres lograr?")).toHaveValue(
    "Bajar de peso y aprender a boxear",
  );
  expect(screen.getByRole("checkbox", { name: "Boxeo" })).toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Calistenia" })).not.toBeChecked();
  expect(screen.getByRole("radio", { name: "Básico" })).toBeChecked();
  expect(screen.getByRole("combobox", { name: /días a la semana/ })).toHaveTextContent("4 días");
  expect(screen.getByLabelText("Lesiones o molestias (opcional)")).toHaveValue("Rodilla derecha");
  expect(screen.getByRole("checkbox", { name: "Lazo" })).toBeChecked();
  expect(screen.getByLabelText("Otro equipo (opcional)")).toHaveValue("Rueda abdominal");
  expect(screen.getByLabelText("Edad")).toHaveValue("29");

  await user.clear(screen.getByLabelText("Lesiones o molestias (opcional)"));
  await user.click(save);

  await waitFor(() => expect(student.callsTo("saveQuestionnaire")).toHaveLength(1));
  expect(student.callsTo("saveQuestionnaire")[0]![0]).toMatchObject({
    injuries: null,
    equipment: ["Lazo", "Rueda abdominal"],
  });
  expect(await screen.findByText("Cuestionario actualizado")).toBeInTheDocument();
});

it("marca el campo que rechaza la API (INVALID_QUESTIONNAIRE)", async () => {
  const student = new FakeStudentRepository({
    questionnaire: sampleQuestionnaire,
    errors: {
      saveQuestionnaire: [new AppError("INVALID_QUESTIONNAIRE", 422, undefined, { field: "age" })],
    },
  });
  const { user } = setup(student);

  await user.click(await submitButton("Guardar cambios"));

  const age = screen.getByLabelText("Edad");
  await waitFor(() => expect(age).toHaveAccessibleDescription("Revisa esta respuesta."));
  expect(age).toHaveFocus();
  expect(screen.getByText("Revisa la respuesta marcada.")).toBeInTheDocument();
  expect(mockRouter.push).not.toHaveBeenCalled();
});

it("sin acceso directo vigente muestra las respuestas sin dejar cambiarlas", async () => {
  const student = new FakeStudentRepository({
    questionnaire: sampleQuestionnaire,
    overview: {
      ...sampleOverview,
      directAccess: { active: false, daysLeft: 0, questionnaireCompleted: true },
    },
  });
  setup(student);

  expect(
    await screen.findByText(
      "Tu acceso directo no está vigente: puedes ver tus respuestas, pero no cambiarlas.",
    ),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ver el acceso directo" })).toHaveAttribute(
    "href",
    "/acceso-directo",
  );
  expect(await submitButton("Guardar cambios")).toBeDisabled();
  expect(screen.getByLabelText("¿Qué quieres lograr?")).toBeDisabled();
  expect(screen.getByRole("checkbox", { name: "Boxeo" })).toBeDisabled();
});

it("si la API responde NO_ACCESS al enviar, lo dice sin hablar de «este plan»", async () => {
  const student = new FakeStudentRepository({
    questionnaire: sampleQuestionnaire,
    errors: { saveQuestionnaire: [new AppError("NO_ACCESS", 403)] },
  });
  const { user } = setup(student);

  await user.click(await submitButton("Guardar cambios"));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Tu acceso directo no está vigente: ya no puedes enviar el cuestionario.",
  );
});

it("si no carga, muestra el error con «Reintentar»", async () => {
  const student = new FakeStudentRepository({
    // Las consultas reintentan una vez (planeación front §6): fallan las dos.
    errors: {
      getQuestionnaire: [new AppError("NETWORK_ERROR", 0), new AppError("NETWORK_ERROR", 0)],
    },
  });
  const { user } = setup(student);

  const retry = await screen.findByRole("button", { name: "Reintentar" }, { timeout: 5000 });
  await user.click(retry);

  expect(await submitButton()).toBeInTheDocument();
  expect(within(document.body).queryByText(/conexión/)).not.toBeInTheDocument();
});
