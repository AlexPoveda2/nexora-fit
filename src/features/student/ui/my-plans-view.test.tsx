import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { formatDate } from "@/shared/lib/format-date";
import {
  FakeStudentRepository,
  SAM_WHATSAPP_URL,
  sampleOverview,
} from "@/test/fakes/fake-student-repository";
import { renderWithContainer } from "@/test/render";

import type { Overview } from "../domain/overview";

import { MyPlansView } from "./my-plans-view";

function setup(student = new FakeStudentRepository()) {
  renderWithContainer(<MyPlansView />, { student });
  return { student };
}

it("saluda por el primer nombre", async () => {
  setup();

  expect(await screen.findByText("Hola, Laura")).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 1, name: "Mis planes" })).toBeInTheDocument();
});

it("muestra el plan personalizado arriba de todo", async () => {
  setup();

  const custom = await screen.findByRole("article", { name: "Plan de Laura" });
  expect(within(custom).getByText("Tu plan personalizado")).toBeInTheDocument();
  expect(within(custom).getByRole("link", { name: "Entrenar Plan de Laura" })).toHaveAttribute(
    "href",
    "/mis-planes/p-3h8k2q",
  );
  // Vence a medianoche del 27 de junio: el último día es el 26 (#179).
  expect(
    within(custom).getByText(`Vence el ${formatDate("2027-06-26T12:00:00-05:00")}`),
  ).toBeInTheDocument();
  const articles = screen.getAllByRole("article");
  expect(articles[0]).toBe(custom);
});

it("un plan personalizado pendiente dice que Sam lo está armando, sin entrenar (PER-5, PER-7)", async () => {
  setup(
    new FakeStudentRepository({
      overview: {
        ...sampleOverview,
        ownedPlans: [],
        customPlans: [
          {
            slug: "p-3h8k2q",
            name: "Plan de Laura",
            status: "awaiting",
            awaitingSince: "2026-12-10T15:00:00Z",
            whatsappUrl: "https://wa.me/573001234567?text=Hola%20Sam",
          },
        ],
      },
    }),
  );

  const custom = await screen.findByRole("article", { name: "Plan de Laura" });
  expect(within(custom).getByText("Sam está armando tu plan")).toBeInTheDocument();
  expect(within(custom).getByText(/Te avisamos por correo cuando esté listo/)).toBeInTheDocument();
  expect(within(custom).queryByRole("link", { name: /Entrenar/ })).not.toBeInTheDocument();
  expect(
    within(custom).getByRole("link", { name: /Escribirle a Sam por WhatsApp/ }),
  ).toHaveAttribute("href", "https://wa.me/573001234567?text=Hola%20Sam");
  // Tiene un plan, aunque todavía no pueda entrenarlo.
  expect(screen.queryByText("Aún no tienes planes")).not.toBeInTheDocument();
});

it("muestra los planes comprados con progreso y vencimiento", async () => {
  setup();

  const boxeo = await screen.findByRole("article", { name: "Boxeo Básico" });
  expect(within(boxeo).getByText("5 de 24 días")).toBeInTheDocument();
  expect(
    within(boxeo).getByRole("progressbar", { name: "Avance en Boxeo Básico" }),
  ).toHaveAttribute("aria-valuenow", "21");
  // `expires_at` es exclusivo: 2027-10-23 a medianoche de Colombia → el último día es el 22 (#179).
  expect(
    within(boxeo).getByText(`Vence el ${formatDate("2027-10-22T12:00:00-05:00")}`),
  ).toBeInTheDocument();
  expect(within(boxeo).getByRole("link", { name: "Entrenar Boxeo Básico" })).toHaveAttribute(
    "href",
    "/mis-planes/boxeo?nivel=basico",
  );
});

it("muestra los planes que no tiene con Desbloquear hacia el checkout", async () => {
  setup();

  const gimnasio = await screen.findByRole("article", { name: "Gimnasio" });
  expect(within(gimnasio).getByText(/160\.000/)).toBeInTheDocument();
  expect(within(gimnasio).getByRole("link", { name: "Desbloquear Gimnasio" })).toHaveAttribute(
    "href",
    "/checkout/plan-gimnasio",
  );
  // Sin producto activo no se puede comprar suelto: sin botón.
  const running = screen.getByRole("article", { name: "Running" });
  expect(within(running).queryByRole("link")).not.toBeInTheDocument();
  expect(within(running).getByText("No está a la venta por ahora.")).toBeInTheDocument();
});

it("muestra la tarjeta del acceso directo con los días restantes, sin WhatsApp", async () => {
  setup();

  const card = await screen.findByRole("article", { name: "Habla con Sam" });
  expect(within(card).getByText("Quedan 21 días")).toBeInTheDocument();
  expect(within(card).queryByRole("link", { name: /whatsapp/i })).not.toBeInTheDocument();
  expect(within(card).getByRole("link", { name: "Llenar cuestionario" })).toHaveAttribute(
    "href",
    "/mis-planes/cuestionario",
  );
});

it("sin cuestionario no pide el enlace de WhatsApp a la API", async () => {
  const { student } = setup();

  await screen.findByRole("article", { name: "Habla con Sam" });

  expect(student.callsTo("directAccess")).toEqual([]);
});

it("con el cuestionario enviado muestra «Escribirle a Sam por WhatsApp» con el enlace de la API", async () => {
  const overview: Overview = {
    ...sampleOverview,
    directAccess: { active: true, daysLeft: 9, questionnaireCompleted: true },
  };
  setup(new FakeStudentRepository({ overview }));

  const card = await screen.findByRole("article", { name: "Habla con Sam" });
  const whatsapp = await within(card).findByRole("link", {
    name: /Escribirle a Sam por WhatsApp/,
  });
  expect(whatsapp).toHaveAttribute("href", SAM_WHATSAPP_URL);
  expect(whatsapp).toHaveAttribute("target", "_blank");
  expect(whatsapp).toHaveAttribute("rel", "noopener noreferrer");
  expect(whatsapp).toHaveAccessibleName("Escribirle a Sam por WhatsApp (se abre en otra pestaña)");
});

it("si la API no manda el enlace, no hay botón de WhatsApp (el front no lo arma)", async () => {
  const overview: Overview = {
    ...sampleOverview,
    directAccess: { active: true, daysLeft: 9, questionnaireCompleted: true },
  };
  const student = new FakeStudentRepository({ overview, whatsappUrl: null });
  setup(student);

  const card = await screen.findByRole("article", { name: "Habla con Sam" });
  await waitFor(() => expect(student.callsTo("directAccess")).toHaveLength(1));
  await waitFor(() =>
    expect(within(card).queryByRole("status", { name: /Cargando/ })).not.toBeInTheDocument(),
  );
  expect(within(card).queryByRole("link", { name: /WhatsApp/ })).not.toBeInTheDocument();
  expect(
    within(card).getByText("El botón para escribirle a Sam aparece aquí apenas esté disponible."),
  ).toBeInTheDocument();
  expect(within(card).getByRole("link", { name: "Editar mis respuestas" })).toBeInTheDocument();
});

it("si falla el enlace de WhatsApp, lo dice y deja reintentar", async () => {
  const overview: Overview = {
    ...sampleOverview,
    directAccess: { active: true, daysLeft: 9, questionnaireCompleted: true },
  };
  const student = new FakeStudentRepository({
    overview,
    // Un 4xx no se reintenta solo (planeación front §6).
    errors: { directAccess: [new AppError("RATE_LIMITED", 429)] },
  });
  setup(student);
  const user = userEvent.setup();

  const card = await screen.findByRole("article", { name: "Habla con Sam" });
  await user.click(
    await within(card).findByRole("button", { name: "Reintentar" }, { timeout: 5000 }),
  );

  expect(
    await within(card).findByRole("link", { name: /Escribirle a Sam por WhatsApp/ }),
  ).toHaveAttribute("href", SAM_WHATSAPP_URL);
});

it("con el cuestionario enviado deja editarlo, y vencido no lo ofrece", async () => {
  const overview: Overview = {
    ...sampleOverview,
    directAccess: { active: true, daysLeft: 9, questionnaireCompleted: true },
  };
  setup(new FakeStudentRepository({ overview }));

  const card = await screen.findByRole("article", { name: "Habla con Sam" });
  expect(within(card).queryByRole("link", { name: "Llenar cuestionario" })).not.toBeInTheDocument();
  expect(within(card).getByRole("link", { name: "Editar mis respuestas" })).toHaveAttribute(
    "href",
    "/mis-planes/cuestionario",
  );
});

it("avisa cuando al acceso directo le quedan 3 días o menos", async () => {
  const overview: Overview = {
    ...sampleOverview,
    directAccess: { active: true, daysLeft: 1, questionnaireCompleted: true },
  };
  setup(new FakeStudentRepository({ overview }));

  const card = await screen.findByRole("article", { name: "Habla con Sam" });
  expect(within(card).getByText("Queda 1 día")).toHaveClass("text-warning");
});

it("con el acceso directo vencido ofrece volver a tomarlo", async () => {
  const overview: Overview = {
    ...sampleOverview,
    directAccess: { active: false, daysLeft: 0, questionnaireCompleted: true },
  };
  setup(new FakeStudentRepository({ overview }));

  const card = await screen.findByRole("article", { name: "Habla con Sam" });
  expect(within(card).getByText("Venció")).toBeInTheDocument();
  expect(within(card).queryByRole("link", { name: /cuestionario|respuestas|WhatsApp/ })).toBeNull();
  expect(within(card).getByRole("link", { name: "Ver el acceso directo" })).toHaveAttribute(
    "href",
    "/acceso-directo",
  );
});

it("sin planes propios muestra el estado vacío, y sigue el acceso directo", async () => {
  const overview: Overview = { ...sampleOverview, customPlans: [], ownedPlans: [] };
  setup(new FakeStudentRepository({ overview }));

  expect(await screen.findByText("Aún no tienes planes")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ver planes" })).toHaveAttribute("href", "/#deportes");
  expect(screen.getByRole("article", { name: "Habla con Sam" })).toBeInTheDocument();
  expect(screen.getByRole("article", { name: "Gimnasio" })).toBeInTheDocument();
});

it("sin acceso directo no muestra su tarjeta", async () => {
  setup(new FakeStudentRepository({ overview: { ...sampleOverview, directAccess: null } }));

  await screen.findByRole("article", { name: "Boxeo Básico" });
  expect(screen.queryByRole("article", { name: "Habla con Sam" })).not.toBeInTheDocument();
});

it("muestra esqueletos mientras carga", () => {
  setup();

  expect(screen.getByRole("status", { name: "Cargando tus planes" })).toBeInTheDocument();
});

it("si falla, muestra el error y reintenta", async () => {
  // Las queries reintentan una vez los errores que no son 4xx (core/providers.tsx).
  const offline = new AppError("NETWORK_ERROR", 0);
  const student = new FakeStudentRepository({ errors: { overview: [offline, offline] } });
  setup(student);

  expect(await screen.findByRole("alert", {}, { timeout: 3000 })).toHaveTextContent(
    "Revisa tu conexión",
  );
  await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(await screen.findByRole("article", { name: "Boxeo Básico" })).toBeInTheDocument();
  expect(student.callsTo("overview")).toHaveLength(3);
});

it("con la sesión vencida no pinta un error (el 401 global lleva a /acceder)", async () => {
  const student = new FakeStudentRepository({
    errors: { overview: [new AppError("UNAUTHENTICATED", 401)] },
  });
  setup(student);

  expect(await screen.findByRole("status", { name: "Cargando tus planes" })).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("«Vence en N días» cuenta hasta el último día, no hasta ends_at (#179)", async () => {
  // Vence a la medianoche de Colombia de pasado mañana: el último día en que sirve es mañana.
  const bogotaDay = (ms: number) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(ms);
  const now = Date.now();
  const expiresAt = `${bogotaDay(now + 2 * 24 * 60 * 60 * 1000)}T05:00:00Z`;
  const overview: Overview = {
    ...sampleOverview,
    ownedPlans: [
      {
        ...sampleOverview.ownedPlans[0]!,
        expiresAt,
        renewal: { productSlug: "plan-boxeo", months: null, level: "basic" },
      },
    ],
  };
  setup(new FakeStudentRepository({ overview }));

  const boxeo = await screen.findByRole("article", { name: "Boxeo Básico" });
  expect(within(boxeo).getByText("Vence mañana")).toBeInTheDocument();
  expect(
    within(boxeo).getByText(`Vence el ${formatDate(new Date(now + 86_400_000).toISOString())}`),
  ).toBeInTheDocument();
});

it("un plan por vencer avisa cuántos días le quedan y lleva a renovarlo con su duración", async () => {
  const expiresAt = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
  const overview: Overview = {
    ...sampleOverview,
    ownedPlans: [
      {
        ...sampleOverview.ownedPlans[0]!,
        expiresAt,
        renewal: { productSlug: "plan-boxeo", months: 3, level: "basic" },
      },
      sampleOverview.ownedPlans[1]!,
    ],
  };
  setup(new FakeStudentRepository({ overview }));

  const boxeo = await screen.findByRole("article", { name: "Boxeo Básico" });
  expect(within(boxeo).getByText("Vence en 5 días")).toBeInTheDocument();
  expect(within(boxeo).getByRole("link", { name: "Renovar Boxeo Básico" })).toHaveAttribute(
    "href",
    "/checkout/plan-boxeo?meses=3&nivel=basico",
  );
  // Sin `renewal`, ni insignia ni botón.
  const calistenia = screen.getByRole("article", { name: "Calistenia Intermedio" });
  expect(within(calistenia).queryByRole("link", { name: /Renovar/ })).not.toBeInTheDocument();
});

it("ofrece completar el pack por el total de la API", async () => {
  setup(
    new FakeStudentRepository({
      overview: {
        ...sampleOverview,
        packUpgrade: { productSlug: "pack-completo", totalCop: 80_000, months: 12, level: "basic" },
      },
    }),
  );

  const card = await screen.findByRole("article", { name: "Pack completo Básico" });
  expect(
    within(card).getByRole("link", { name: /Completa el pack por \$\s80\.000/ }),
  ).toHaveAttribute("href", "/checkout/pack-completo?meses=12&nivel=basico");
  expect(within(card).getByText(/ya descuenta lo que pagaste/)).toBeInTheDocument();
  expect(
    within(card).getByText(/Acceso por 1 año; al pagar puedes elegir otra duración/),
  ).toBeInTheDocument();
});

it("sin `pack_upgrade` no hay tarjeta del pack", async () => {
  setup(new FakeStudentRepository({ overview: { ...sampleOverview, packUpgrade: null } }));

  await screen.findByRole("article", { name: "Boxeo Básico" });
  expect(screen.queryByRole("article", { name: "Pack completo" })).not.toBeInTheDocument();
});

describe("niveles (politicas.md NIV-1, NIV-4, NIV-6)", () => {
  const boxeo = sampleOverview.ownedPlans[0]!;

  it("una tarjeta por nivel comprado, con su insignia; Entrenar abre ese nivel", async () => {
    const overview: Overview = {
      ...sampleOverview,
      ownedPlans: [
        boxeo,
        { ...boxeo, level: "intermediate", progress: { completedDays: 1, totalDays: 5 } },
      ],
    };
    setup(new FakeStudentRepository({ overview }));

    const basic = await screen.findByRole("article", { name: "Boxeo Básico" });
    const intermediate = screen.getByRole("article", { name: "Boxeo Intermedio" });
    expect(within(intermediate).getByText("1 de 5 días")).toBeInTheDocument();
    expect(within(basic).getByRole("link", { name: "Entrenar Boxeo Básico" })).toHaveAttribute(
      "href",
      "/mis-planes/boxeo?nivel=basico",
    );
    expect(
      within(intermediate).getByRole("link", { name: "Entrenar Boxeo Intermedio" }),
    ).toHaveAttribute("href", "/mis-planes/boxeo?nivel=intermedio");
  });

  it("lo comprado antes de los niveles dice «Básico e Intermedio» y abre el plan sin nivel", async () => {
    const overview: Overview = { ...sampleOverview, ownedPlans: [{ ...boxeo, level: null }] };
    setup(new FakeStudentRepository({ overview }));

    const card = await screen.findByRole("article", { name: "Boxeo Básico e Intermedio" });
    expect(within(card).getByRole("link", { name: /^Entrenar/ })).toHaveAttribute(
      "href",
      "/mis-planes/boxeo",
    );
  });

  it("en el Básico ofrece «Sube a Intermedio −20 %» hacia el checkout del Intermedio", async () => {
    const overview: Overview = {
      ...sampleOverview,
      ownedPlans: [{ ...boxeo, levelUp: { productSlug: "plan-boxeo", discountPct: 20 } }],
    };
    setup(new FakeStudentRepository({ overview }));

    const card = await screen.findByRole("article", { name: "Boxeo Básico" });
    const link = within(card).getByRole("link", {
      name: "Sube a Intermedio en Boxeo con 20 % de descuento",
    });
    expect(link).toHaveAttribute("href", "/checkout/plan-boxeo?nivel=intermedio");
    // Se ve «−20 %»; el lector de pantalla oye «con 20 % de descuento».
    expect(within(link).getByText("−20 %")).toHaveAttribute("aria-hidden");
  });

  it("la renovación de lo de antes de los niveles no lleva nivel: se elige en el checkout", async () => {
    const overview: Overview = {
      ...sampleOverview,
      ownedPlans: [
        {
          ...boxeo,
          level: null,
          expiresAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
          renewal: { productSlug: "plan-boxeo", months: 3, level: null },
        },
      ],
    };
    setup(new FakeStudentRepository({ overview }));

    const card = await screen.findByRole("article", { name: "Boxeo Básico e Intermedio" });
    expect(within(card).getByRole("link", { name: /^Renovar/ })).toHaveAttribute(
      "href",
      "/checkout/plan-boxeo?meses=3",
    );
  });
});
