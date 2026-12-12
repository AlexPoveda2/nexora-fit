import { focusManager, onlineManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeStudentRepository } from "@/test/fakes/fake-student-repository";
import { renderWithContainer } from "@/test/render";
import { Toaster } from "@/shared/ui/sonner";

import { PlanView } from "./plan-view";
import { useOverview } from "./use-overview";

// /mis-planes montado a la vez: deja ver que marcar un día invalida el overview.
function OverviewProbe() {
  useOverview();
  return null;
}

function setup(student = new FakeStudentRepository()) {
  renderWithContainer(
    <>
      <PlanView slug="boxeo" />
      <OverviewProbe />
      <Toaster />
    </>,
    { student },
  );
  return { student };
}

const dayCard = (name: string) => screen.findByRole("article", { name });
const nav = () => screen.getByRole("navigation", { name: "Semanas" });
// El encabezado de la semana 2 en la navegación: «Semana 2 1/2 días completados».
const week2 = () => within(nav()).getByRole("heading", { level: 3, name: /^Semana 2/ });
/** El botón de un día de la semana 2 en la navegación. */
const week2Day = (day: number) =>
  within(week2().closest("li")!).getByRole("button", { name: new RegExp(`^Día ${day}`) });

it("marcar un día cambia al instante, llama a PUT y refresca el avance", async () => {
  const student = new FakeStudentRepository();
  const release = student.holdProgress();
  setup(student);

  const day = await dayCard("Día 2 · Combinaciones");
  const button = within(day).getByRole("button", { name: "Marcar día completado" });
  expect(button).toHaveAttribute("aria-pressed", "false");
  expect(week2()).toHaveTextContent("1/2");
  const overviewCalls = student.callsTo("overview").length;

  await userEvent.click(button);

  // Antes de que responda la API.
  expect(button).toHaveAttribute("aria-pressed", "true");
  expect(button).toHaveAccessibleName("Día completado");
  expect(week2()).toHaveTextContent("2/2");
  expect(week2Day(2)).toHaveAccessibleName(/, completado$/);
  expect(student.callsTo("markDay")).toEqual([["d-2-2"]]);

  await act(async () => release());

  await waitFor(() => expect(week2()).toHaveTextContent("2/2"));
  await waitFor(() => expect(student.callsTo("overview").length).toBeGreaterThan(overviewCalls));
  expect(student.completedAt("d-2-2")).not.toBeNull();
  expect(button).toHaveFocus();
});

it("desmarcar un día completado llama a DELETE", async () => {
  const { student } = setup();

  await dayCard("Día 2 · Combinaciones");
  await userEvent.click(week2Day(1));
  const day = await dayCard("Día 1 · Gancho");
  const button = within(day).getByRole("button", { name: "Día completado" });
  expect(button).toHaveAttribute("aria-pressed", "true");
  await userEvent.click(button);

  expect(button).toHaveAccessibleName("Marcar día completado");
  expect(button).toHaveAttribute("aria-pressed", "false");
  expect(student.callsTo("unmarkDay")).toEqual([["d-2-1"]]);
});

it("si la API falla, vuelve al estado anterior y avisa con el error", async () => {
  const student = new FakeStudentRepository({
    errors: { markDay: [new AppError("NETWORK_ERROR", 0)] },
  });
  const release = student.holdProgress();
  setup(student);

  const day = await dayCard("Día 2 · Combinaciones");
  const button = within(day).getByRole("button", { name: "Marcar día completado" });
  await userEvent.click(button);
  expect(button).toHaveAccessibleName("Día completado");

  await act(async () => release());

  expect(await screen.findByText("No se guardó el día")).toBeInTheDocument();
  expect(screen.getByText(/Revisa tu conexión/)).toBeInTheDocument();
  expect(button).toHaveAccessibleName("Marcar día completado");
  expect(button).toHaveAttribute("aria-pressed", "false");
  expect(week2()).toHaveTextContent("1/2");
  // Las mutaciones no se reintentan solas.
  expect(student.callsTo("markDay")).toHaveLength(1);
});

it("un error en un día no deshace otro día marcado mientras tanto", async () => {
  const student = new FakeStudentRepository({
    errors: { unmarkDay: [new AppError("NETWORK_ERROR", 0)] },
  });
  const release = student.holdProgress();
  setup(student);

  // Se marca un día y, mientras guarda, se desmarca otro (un día a la vista a la vez).
  await userEvent.click(
    within(await dayCard("Día 2 · Combinaciones")).getByRole("button", {
      name: "Marcar día completado",
    }),
  );
  await userEvent.click(week2Day(1));
  const done = within(await dayCard("Día 1 · Gancho")).getByRole("button", {
    name: "Día completado",
  });
  await userEvent.click(done);
  expect(done).toHaveAccessibleName("Marcar día completado");
  expect(week2Day(2)).toHaveAccessibleName(/, completado$/);

  await act(async () => release());

  expect(await screen.findByText("No se guardó el día")).toBeInTheDocument();
  expect(done).toHaveAccessibleName("Día completado");
  expect(week2Day(2)).toHaveAccessibleName(/, completado$/);
});

it("un segundo clic mientras guarda no manda otra petición", async () => {
  const student = new FakeStudentRepository();
  const release = student.holdProgress();
  setup(student);

  const day = await dayCard("Día 2 · Combinaciones");
  const button = within(day).getByRole("button", { name: "Marcar día completado" });
  await userEvent.click(button);
  await userEvent.click(button);

  expect(student.callsTo("markDay")).toHaveLength(1);
  expect(student.callsTo("unmarkDay")).toHaveLength(0);
  expect(button).toHaveAccessibleName("Día completado");
  await act(async () => release());
});

it("ir a otro día y volver mientras guarda no permite mandar la petición contraria", async () => {
  const student = new FakeStudentRepository();
  const release = student.holdProgress();
  setup(student);

  const first = within(await dayCard("Día 2 · Combinaciones")).getByRole("button", {
    name: "Marcar día completado",
  });
  await userEvent.click(first);
  await userEvent.click(week2Day(1));
  await userEvent.click(week2Day(2));
  const again = within(await dayCard("Día 2 · Combinaciones")).getByRole("button", {
    name: "Día completado",
  });
  await userEvent.click(again);

  expect(student.callsTo("markDay")).toHaveLength(1);
  expect(student.callsTo("unmarkDay")).toHaveLength(0);
  await act(async () => release());
});

it("un refetch del nivel por foco mientras guarda no deshace el cambio optimista", async () => {
  const student = new FakeStudentRepository();
  const release = student.holdProgress();
  setup(student);

  const button = within(await dayCard("Día 2 · Combinaciones")).getByRole("button", {
    name: "Marcar día completado",
  });
  await userEvent.click(button);
  const levelCalls = student.callsTo("level").length;
  act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });

  expect(student.callsTo("level")).toHaveLength(levelCalls);
  expect(button).toHaveAccessibleName("Día completado");
  await act(async () => release());
  act(() => focusManager.setFocused(undefined));
});

it("sin red no se queda pausado: falla, revierte y avisa", async () => {
  const student = new FakeStudentRepository({
    errors: { markDay: [new AppError("NETWORK_ERROR", 0)] },
  });
  setup(student);
  const button = within(await dayCard("Día 2 · Combinaciones")).getByRole("button", {
    name: "Marcar día completado",
  });

  // Los avisos de las pruebas anteriores siguen en el store de sonner: se cuenta uno más.
  const toasts = () => screen.queryAllByText("No se guardó el día").length;
  const before = toasts();
  act(() => onlineManager.setOnline(false));
  try {
    await userEvent.click(button);

    await waitFor(() => expect(toasts()).toBe(before + 1));
    expect(student.callsTo("markDay")).toHaveLength(1);
    expect(button).toHaveAccessibleName("Marcar día completado");
  } finally {
    act(() => onlineManager.setOnline(true));
  }
});
