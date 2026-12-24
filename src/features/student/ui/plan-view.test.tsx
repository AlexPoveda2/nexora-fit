import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeMediaEngine } from "@/test/fakes/fake-media-engine";
import { FakePlaybackRepository } from "@/test/fakes/fake-playback-repository";
import {
  FakeStudentRepository,
  sampleLevels,
  sampleOverview,
  samplePlans,
} from "@/test/fakes/fake-student-repository";
import { renderWithContainer } from "@/test/render";

import type { PlanLevel } from "../domain/plan";

import { PlanView } from "./plan-view";

beforeAll(() => {
  HTMLMediaElement.prototype.play = jest.fn().mockResolvedValue(undefined);
});

function setup(
  slug = "boxeo",
  student = new FakeStudentRepository(),
  initialLevel: "basic" | "intermediate" | null = null,
) {
  const playback = new FakePlaybackRepository();
  const mediaEngine = new FakeMediaEngine();
  renderWithContainer(<PlanView slug={slug} initialLevel={initialLevel} />, {
    student,
    playback,
    mediaEngine,
  });
  return { student, playback };
}

const nav = () => screen.getByRole("navigation", { name: "Semanas" });
const levelButton = (name: string) =>
  within(screen.getByRole("group", { name: "Nivel" })).getByRole("button", {
    name: new RegExp(`^${name}`),
  });
/** El botón de un día en la navegación: dentro de la tarjeta de su semana. */
const dayButton = (week: number, day: number) => {
  const card = within(nav())
    .getByRole("heading", { level: 3, name: new RegExp(`^Semana ${week}`) })
    .closest("li");
  return within(card!).getByRole("button", { name: new RegExp(`^Día ${day}`) });
};

it("muestra Básico | Intermedio, las semanas y abre el primer día sin completar", async () => {
  setup();

  expect(await screen.findByRole("heading", { level: 1, name: "Boxeo" })).toBeInTheDocument();
  expect(levelButton("Básico")).toHaveAttribute("aria-pressed", "true");
  expect(levelButton("Básico")).toHaveTextContent("2 sem · 2 días/sem");
  expect(levelButton("Intermedio")).toHaveAttribute("aria-pressed", "false");

  await screen.findByRole("article", { name: "Día 2 · Combinaciones" });
  expect(within(nav()).getByRole("heading", { name: /^Semana 1/ })).toHaveTextContent(
    "Semana 12/2 días completados",
  );
  expect(dayButton(2, 2)).toHaveAttribute("aria-current", "step");
  expect(dayButton(1, 1)).toHaveAccessibleName("Día 1 Guardia y recto , completado");
  expect(dayButton(1, 1)).not.toHaveAttribute("aria-current");
  // Un solo día a la vista.
  expect(screen.getAllByRole("article")).toHaveLength(1);
  expect(screen.getByText("Semana 2", { selector: "article p" })).toBeInTheDocument();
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

it("elegir un día en la navegación lo muestra", async () => {
  setup();

  await screen.findByRole("article", { name: "Día 2 · Combinaciones" });
  await userEvent.click(dayButton(1, 1));

  expect(screen.getByRole("article", { name: "Día 1 · Guardia y recto" })).toBeInTheDocument();
  expect(dayButton(1, 1)).toHaveAttribute("aria-current", "step");
  expect(screen.queryByRole("article", { name: "Día 2 · Combinaciones" })).not.toBeInTheDocument();
});

it("«Anterior» y «Siguiente» recorren los días cruzando semanas y llevan el foco al día", async () => {
  setup();

  await screen.findByRole("article", { name: "Día 2 · Combinaciones" });
  const pager = () => screen.getByRole("navigation", { name: "Otros días" });
  expect(within(pager()).queryByRole("button", { name: /Siguiente/ })).not.toBeInTheDocument();

  await userEvent.click(within(pager()).getByRole("button", { name: /Anterior Semana 2 · Día 1/ }));
  await waitFor(() =>
    expect(screen.getByRole("heading", { level: 2, name: "Día 1 · Gancho" })).toHaveFocus(),
  );

  await userEvent.click(within(pager()).getByRole("button", { name: /Anterior Semana 1 · Día 2/ }));
  expect(screen.getByRole("article", { name: "Día 2 · Cruzado" })).toBeInTheDocument();

  await userEvent.click(
    within(pager()).getByRole("button", { name: /Siguiente Semana 2 · Día 1/ }),
  );
  expect(screen.getByRole("article", { name: "Día 1 · Gancho" })).toBeInTheDocument();
});

it("con el día completado, «Siguiente» pasa a ser la acción principal", async () => {
  setup();

  await screen.findByRole("article", { name: "Día 2 · Combinaciones" });
  await userEvent.click(dayButton(1, 1));

  const next = within(screen.getByRole("navigation", { name: "Otros días" })).getByRole("button", {
    name: /Siguiente/,
  });
  expect(next).toHaveAttribute("data-variant", "default");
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

  await screen.findByRole("article", { name: "Día 2 · Combinaciones" });
  expect(student.callsTo("level")).toEqual([["boxeo", "basic"]]);
  await userEvent.click(levelButton("Intermedio"));

  expect(await screen.findByRole("article", { name: "Día 1 · Defensas" })).toBeInTheDocument();
  expect(student.callsTo("level")).toEqual([
    ["boxeo", "basic"],
    ["boxeo", "intermediate"],
  ]);
});

it("al cambiar de nivel con el teclado, el foco se queda en el selector", async () => {
  setup();

  await screen.findByRole("article", { name: "Día 2 · Combinaciones" });
  levelButton("Intermedio").focus();
  await userEvent.keyboard("{Enter}");

  expect(await screen.findByRole("article", { name: "Día 1 · Defensas" })).toBeInTheDocument();
  expect(levelButton("Intermedio")).toHaveFocus();
  expect(levelButton("Intermedio")).toHaveAttribute("aria-pressed", "true");
});

it("un plan personalizado no tiene selector de nivel", async () => {
  setup("p-3h8k2q");

  expect(
    await screen.findByRole("heading", { level: 1, name: "Plan de Laura" }),
  ).toBeInTheDocument();
  expect(await screen.findByRole("article", { name: "Día 1 · Fuerza" })).toBeInTheDocument();
  expect(screen.queryByRole("group", { name: "Nivel" })).not.toBeInTheDocument();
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
  expect(levelButton("Básico")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(await screen.findByRole("article", { name: "Día 2 · Combinaciones" })).toBeInTheDocument();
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

  // Tenía ese nivel (venció con la página abierta): no se le dice que nunca lo compró.
  expect(
    await screen.findByRole("heading", { level: 2, name: "No tienes acceso a este plan" }),
  ).toBeInTheDocument();
  expect(await screen.findByRole("link", { name: "Desbloquear" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
});

it("los encabezados siguen el orden h1 plan, h2 progreso, semanas y día, h3 semana y bloque", async () => {
  setup();

  await screen.findByRole("article", { name: "Día 2 · Combinaciones" });
  expect(screen.getByRole("heading", { level: 2, name: "Tu progreso" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 2, name: "Semanas" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 3, name: /^Semana 2/ })).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { level: 2, name: "Día 2 · Combinaciones" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 3, name: "Calentamiento" })).toBeInTheDocument();
});

it("muestra el avance de este plan y el de los demás, con enlace a cada uno", async () => {
  setup();

  const progress = await screen.findByRole("region", { name: "Tu progreso" });
  expect(await within(progress).findByText("21 %")).toBeInTheDocument();
  expect(within(progress).getByText("5 de 24 días")).toBeInTheDocument();
  expect(
    within(progress).getByRole("progressbar", { name: "Avance en Boxeo · Básico" }),
  ).toHaveAttribute("aria-valuenow", "21");
  const others = within(progress).getByRole("heading", { name: "Tus otros planes" });
  expect(others).toBeInTheDocument();
  expect(within(progress).getByRole("link", { name: /^Calistenia/ })).toHaveAttribute(
    "href",
    "/mis-planes/calistenia?nivel=intermedio",
  );
  expect(within(progress).queryByRole("link", { name: /^Boxeo/ })).not.toBeInTheDocument();
});

it("en un personalizado, su avance sale de su nivel y debajo van los planes estándar", async () => {
  setup("p-3h8k2q");

  const progress = await screen.findByRole("region", { name: "Tu progreso" });
  expect(await within(progress).findByText("0 de 1 día")).toBeInTheDocument();
  expect(
    within(progress).getByRole("progressbar", { name: "Avance en Plan de Laura" }),
  ).toBeInTheDocument();
  expect(within(progress).getByRole("link", { name: /^Boxeo/ })).toHaveAttribute(
    "href",
    "/mis-planes/boxeo?nivel=basico",
  );
});

it("si /me/overview falla, la rutina sigue y el avance no se muestra", async () => {
  const student = new FakeStudentRepository({
    errors: { overview: [new AppError("RATE_LIMITED", 429)] },
  });
  setup("boxeo", student);

  expect(await screen.findByRole("article", { name: "Día 2 · Combinaciones" })).toBeInTheDocument();
  await waitFor(() =>
    expect(screen.queryByRole("region", { name: "Tu progreso" })).not.toBeInTheDocument(),
  );
});

it("enlaza a la biblioteca de técnicas del plan", async () => {
  setup();

  expect(await screen.findByRole("link", { name: "Técnicas" })).toHaveAttribute(
    "href",
    "/mis-planes/boxeo/tecnicas",
  );
});

describe("niveles (politicas.md NIV-1, NIV-4)", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));

  // Boxeo con solo el Básico: la API solo trae los niveles comprados y ofrece subir.
  const onlyBasic = () =>
    new FakeStudentRepository({
      plans: samplePlans.map((plan) =>
        plan.slug === "boxeo"
          ? { ...plan, levels: plan.levels.filter((level) => level.level === "basic") }
          : plan,
      ),
      overview: {
        ...sampleOverview,
        ownedPlans: sampleOverview.ownedPlans.map((plan) =>
          plan.slug === "boxeo"
            ? { ...plan, levelUp: { productSlug: "plan-boxeo", discountPct: 20 } }
            : plan,
        ),
      },
    });

  it("si el nivel que nunca compró responde 403, ofrece comprar ese nivel (NIV-1)", async () => {
    const student = new FakeStudentRepository({
      errors: { level: [new AppError("NO_ACCESS", 403)] },
      overview: {
        ...sampleOverview,
        ownedPlans: sampleOverview.ownedPlans.map((plan) =>
          plan.slug === "boxeo"
            ? { ...plan, levelUp: { productSlug: "plan-boxeo", discountPct: 20 } }
            : plan,
        ),
      },
    });
    setup("boxeo", student, "intermediate");

    expect(
      await screen.findByRole("heading", { level: 2, name: "No tienes el nivel Intermedio" }),
    ).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Comprar Intermedio" })).toHaveAttribute(
      "href",
      "/checkout/plan-boxeo?nivel=intermedio",
    );
  });

  it("el otro nivel del mismo plan en «Tus otros planes» se abre sin navegar", async () => {
    const user = userEvent.setup();
    const student = new FakeStudentRepository({
      overview: {
        ...sampleOverview,
        ownedPlans: [
          ...sampleOverview.ownedPlans,
          { ...sampleOverview.ownedPlans[0]!, level: "intermediate" },
        ],
      },
    });
    setup("boxeo", student);

    await screen.findByRole("article", { name: "Día 2 · Combinaciones" });
    const progress = screen.getByRole("region", { name: "Tu progreso" });
    await user.click(within(progress).getByRole("link", { name: /^Boxeo · Intermedio/ }));

    expect(await screen.findByRole("article", { name: "Día 1 · Defensas" })).toBeInTheDocument();
    expect(levelButton("Intermedio")).toHaveAttribute("aria-pressed", "true");
    expect(window.location.search).toBe("?nivel=intermedio");
  });

  it("al volver al nivel de entrada también lo deja en ?nivel=", async () => {
    const user = userEvent.setup();
    setup("boxeo", new FakeStudentRepository(), "intermediate");

    await screen.findByRole("article", { name: "Día 1 · Defensas" });
    await user.click(levelButton("Básico"));
    await user.click(levelButton("Intermedio"));

    expect(window.location.search).toBe("?nivel=intermedio");
  });

  it("con ?nivel=intermedio abre el Intermedio", async () => {
    setup("boxeo", new FakeStudentRepository(), "intermediate");

    await screen.findByRole("article", { name: "Día 1 · Defensas" });
    expect(levelButton("Intermedio")).toHaveAttribute("aria-pressed", "true");
  });

  it("al cambiar de nivel lo deja en ?nivel=", async () => {
    const user = userEvent.setup();
    setup();

    await screen.findByRole("article", { name: "Día 2 · Combinaciones" });
    await user.click(levelButton("Intermedio"));

    expect(window.location.search).toBe("?nivel=intermedio");
  });

  it("con solo el Básico no hay selector y ofrece «Sube a Intermedio» con su descuento", async () => {
    setup("boxeo", onlyBasic());

    await screen.findByRole("article", { name: "Día 2 · Combinaciones" });
    expect(screen.queryByRole("group", { name: "Nivel" })).not.toBeInTheDocument();
    expect(
      await screen.findByRole("link", {
        name: "Sube a Intermedio en Boxeo con 20 % de descuento",
      }),
    ).toHaveAttribute("href", "/checkout/plan-boxeo?nivel=intermedio");
  });

  it("con ?nivel= de un nivel que no compró, abre el que tiene y ofrece comprar ese", async () => {
    setup("boxeo", onlyBasic(), "intermediate");

    await screen.findByRole("article", { name: "Día 2 · Combinaciones" });
    expect(screen.getByText(/No tienes el nivel Intermedio/)).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Comprar Intermedio" })).toHaveAttribute(
      "href",
      "/checkout/plan-boxeo?nivel=intermedio",
    );
  });
});
