import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeMediaEngine } from "@/test/fakes/fake-media-engine";
import { FakePlaybackRepository } from "@/test/fakes/fake-playback-repository";
import {
  FakeStudentRepository,
  sampleLevels,
  samplePlans,
} from "@/test/fakes/fake-student-repository";
import { renderWithContainer } from "@/test/render";

import type { PlanLevel } from "../domain/plan";

import { PlanView } from "./plan-view";

beforeAll(() => {
  HTMLMediaElement.prototype.play = jest.fn().mockResolvedValue(undefined);
});

function setup(slug = "boxeo", student = new FakeStudentRepository()) {
  const playback = new FakePlaybackRepository();
  const mediaEngine = new FakeMediaEngine();
  renderWithContainer(<PlanView slug={slug} />, { student, playback, mediaEngine });
  return { student, playback };
}

const week = (number: number) =>
  screen.getByRole("button", { name: new RegExp(`^Semana ${number}`) });

it("muestra el plan con Básico | Intermedio y abre la primera semana con días pendientes", async () => {
  setup();

  expect(await screen.findByRole("heading", { level: 1, name: "Boxeo" })).toBeInTheDocument();
  const tabs = screen.getByRole("tablist", { name: "Nivel" });
  expect(within(tabs).getByRole("tab", { name: "Básico" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  expect(within(tabs).getByRole("tab", { name: "Intermedio" })).toHaveAttribute(
    "aria-selected",
    "false",
  );

  await screen.findByRole("button", { name: /^Semana 1/ });
  expect(week(1)).toHaveAccessibleName("Semana 1 2 de 2 días");
  expect(week(1)).toHaveAttribute("aria-expanded", "false");
  expect(week(2)).toHaveAccessibleName("Semana 2 1 de 2 días");
  expect(week(2)).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("article", { name: "Día 2 · Combinaciones" })).toBeInTheDocument();
  expect(
    screen.queryByRole("article", { name: "Día 1 · Guardia y recto" }),
  ).not.toBeInTheDocument();
});

it("cada día muestra duración, bloques y ejercicios con series, tiempo, descanso y notas", async () => {
  setup();

  const day = await screen.findByRole("article", { name: "Día 2 · Combinaciones" });
  expect(within(day).getByText("50 min")).toBeInTheDocument();
  expect(within(day).getByRole("heading", { name: "Calentamiento" })).toBeInTheDocument();
  expect(within(day).getByRole("heading", { name: "Trabajo principal" })).toBeInTheDocument();
  expect(within(day).getByText("Golpe recto al aire")).toBeInTheDocument();
  expect(within(day).getByText("4 rondas · 3 min · Descanso 1 min")).toBeInTheDocument();
  expect(within(day).getByText("Gira la cadera en cada golpe")).toHaveClass("italic");
  expect(within(day).getByText("5 min")).toBeInTheDocument();
});

it("se pueden abrir más semanas", async () => {
  setup();

  await screen.findByRole("button", { name: /^Semana 1/ });
  await userEvent.click(week(1));

  expect(screen.getByRole("article", { name: "Día 1 · Guardia y recto" })).toBeInTheDocument();
  expect(week(2)).toHaveAttribute("aria-expanded", "true");
});

it("▶ en un ejercicio abre el reproductor con ese video y vuelve el foco al cerrar", async () => {
  const { playback } = setup();

  const day = await screen.findByRole("article", { name: "Día 2 · Combinaciones" });
  const button = within(day).getByRole("button", { name: "Ver video: Golpe cruzado" });
  await userEvent.click(button);

  const dialog = await screen.findByRole("dialog", { name: "Golpe cruzado" });
  expect(within(dialog).getByText("Golpe recto al aire")).toBeInTheDocument();
  expect(await within(dialog).findByLabelText(/Golpe cruzado/, { selector: "video" })).toBeTruthy();
  expect(playback.requested).toEqual(["BOX-GOL-002"]);

  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(button).toHaveFocus();
});

it("Intermedio carga su nivel al elegirlo", async () => {
  const { student } = setup();

  await screen.findByRole("button", { name: /^Semana 2/ });
  expect(student.callsTo("level")).toEqual([["boxeo", "basic"]]);
  await userEvent.click(screen.getByRole("tab", { name: "Intermedio" }));

  expect(await screen.findByRole("article", { name: "Día 1 · Defensas" })).toBeInTheDocument();
  expect(student.callsTo("level")).toEqual([
    ["boxeo", "basic"],
    ["boxeo", "intermediate"],
  ]);
});

it("un plan personalizado no tiene pestañas de nivel", async () => {
  setup("p-3h8k2q");

  expect(
    await screen.findByRole("heading", { level: 1, name: "Plan de Laura" }),
  ).toBeInTheDocument();
  expect(await screen.findByRole("article", { name: "Día 1 · Fuerza" })).toBeInTheDocument();
  expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
});

it("sin acceso a un plan que se vende: «Desbloquear» lleva a su checkout", async () => {
  setup("gimnasio");

  const alert = await screen.findByRole("alert");
  expect(
    within(alert).getByRole("heading", { name: "No tienes acceso a este plan" }),
  ).toBeVisible();
  expect(await within(alert).findByText(/Desbloquea Gimnasio/)).toBeInTheDocument();
  expect(within(alert).getByRole("link", { name: "Desbloquear" })).toHaveAttribute(
    "href",
    "/checkout/plan-gimnasio",
  );
});

it("sin acceso a un plan que no se vende: «Desbloquear» lleva a los planes", async () => {
  setup("p-de-otra-persona");

  const alert = await screen.findByRole("alert");
  expect(await within(alert).findByText(/Tu acceso venció/)).toBeInTheDocument();
  expect(within(alert).getByRole("link", { name: "Desbloquear" })).toHaveAttribute(
    "href",
    "/#deportes",
  );
});

it("si falla el plan, muestra el error y reintenta", async () => {
  const offline = new AppError("NETWORK_ERROR", 0);
  const student = new FakeStudentRepository({ errors: { plan: [offline, offline] } });
  setup("boxeo", student);

  expect(await screen.findByRole("alert", {}, { timeout: 3000 })).toHaveTextContent(
    "Revisa tu conexión",
  );
  await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(await screen.findByRole("heading", { level: 1, name: "Boxeo" })).toBeInTheDocument();
});

it("si falla el nivel, el error queda dentro del nivel", async () => {
  const offline = new AppError("NETWORK_ERROR", 0);
  const student = new FakeStudentRepository({ errors: { level: [offline, offline] } });
  setup("boxeo", student);

  expect(await screen.findByRole("alert", {}, { timeout: 3000 })).toHaveTextContent(
    "Revisa tu conexión",
  );
  expect(screen.getByRole("tab", { name: "Básico" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(await screen.findByRole("button", { name: /^Semana 2/ })).toBeInTheDocument();
});

it("un nivel sin semanas lo explica", async () => {
  const levels: PlanLevel[] = sampleLevels.map((level) =>
    level.level === "basic" ? { ...level, weeks: [] } : level,
  );
  setup("boxeo", new FakeStudentRepository({ levels }));
  expect(await screen.findByText("Aún no hay semanas")).toBeInTheDocument();
});

it("un día sin bloques es de descanso", async () => {
  const levels: PlanLevel[] = sampleLevels.map((level) =>
    level.level === "custom"
      ? { ...level, weeks: [{ number: 1, days: [{ ...level.weeks[0]!.days[0]!, blocks: [] }] }] }
      : level,
  );
  setup("p-3h8k2q", new FakeStudentRepository({ levels }));
  const day = await screen.findByRole("article", { name: "Día 1 · Fuerza" });
  expect(within(day).getByText("Día de descanso.")).toBeInTheDocument();
});

it("un plan sin niveles avisa que la rutina está en preparación", async () => {
  const plans = samplePlans.map((plan) => (plan.slug === "boxeo" ? { ...plan, levels: [] } : plan));
  setup("boxeo", new FakeStudentRepository({ plans }));
  expect(await screen.findByText("Tu plan aún no tiene rutina")).toBeInTheDocument();
});

it("sin acceso, si /me/overview falla, «Desbloquear» lleva a los planes", async () => {
  const student = new FakeStudentRepository({
    errors: { overview: [new AppError("RATE_LIMITED", 429)] },
  });
  setup("gimnasio", student);

  expect(await screen.findByRole("link", { name: "Desbloquear" })).toHaveAttribute(
    "href",
    "/#deportes",
  );
});

it("si el nivel responde 403, muestra «Desbloquear» en vez de un error sin salida", async () => {
  const student = new FakeStudentRepository({
    errors: { level: [new AppError("NO_ACCESS", 403)] },
  });
  setup("boxeo", student);

  expect(
    await screen.findByRole("heading", { level: 2, name: "No tienes acceso a este plan" }),
  ).toBeInTheDocument();
  expect(await screen.findByRole("link", { name: "Desbloquear" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
});

it("los encabezados siguen el orden h1 plan, h2, h3 semana, h4 día, h5 bloque", async () => {
  setup();

  await screen.findByRole("article", { name: "Día 2 · Combinaciones" });
  expect(screen.getByRole("heading", { level: 2, name: "Semanas" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 3, name: /^Semana 2/ })).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { level: 4, name: "Día 2 · Combinaciones" }),
  ).toBeInTheDocument();
  expect(
    screen.getAllByRole("heading", { level: 5, name: "Calentamiento" }).length,
  ).toBeGreaterThan(0);
});

it("enlaza a la biblioteca de técnicas del plan", async () => {
  setup();

  expect(await screen.findByRole("link", { name: "Técnicas" })).toHaveAttribute(
    "href",
    "/mis-planes/boxeo/tecnicas",
  );
});
