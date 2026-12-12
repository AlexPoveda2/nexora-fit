import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

import { AppError } from "@/shared/domain/errors";
import { Toaster } from "@/shared/ui/sonner";
import {
  awaitingCustomPlan,
  FakeCustomPlansRepository,
  sampleCustomPlan,
} from "@/test/fakes/fake-custom-plans-repository";
import { renderWithContainer } from "@/test/render";

import { CustomPlansList } from "./custom-plans-list";

afterEach(() => toast.dismiss());

const plans = [
  sampleCustomPlan(),
  sampleCustomPlan({
    id: "plan-pagado",
    name: "Gimnasio para Pedro",
    paymentStatus: "approved",
    paymentLinkUrl: null,
    totalCop: 250_000,
    student: { keyId: "k2", publicId: "P3DR0X", name: "Pedro Ruiz", email: "pedro@correo.com" },
  }),
];

it("lista los planes con el alumno, el total y el estado del pago; cada uno abre su detalle", async () => {
  renderWithContainer(<CustomPlansList />, {
    customPlans: new FakeCustomPlansRepository({ plans }),
  });

  const cards = await screen.findByRole("list", { name: "Planes personalizados" });
  const items = within(cards).getAllByRole("listitem");
  expect(items).toHaveLength(2);
  expect(items[0]).toHaveTextContent("Calistenia + Running para Laura");
  expect(items[0]).toHaveTextContent("Pendiente de pago");
  expect(items[0]).toHaveTextContent("Laura Gómez · A7K4Q9");
  expect(items[0]).toHaveTextContent("$ 320.000");
  expect(within(items[1]!).getByRole("link")).toHaveAttribute(
    "href",
    "/admin/personalizados/plan-pagado",
  );
  expect(items[1]).toHaveTextContent("Pagado");

  // La tabla (desde md) tiene lo mismo.
  const table = screen.getByRole("table");
  expect(within(table).getByRole("link", { name: "Gimnasio para Pedro" })).toHaveAttribute(
    "href",
    "/admin/personalizados/plan-pagado",
  );
  expect(screen.getByRole("link", { name: "Nuevo plan personalizado" })).toHaveAttribute(
    "href",
    "/admin/personalizados/nuevo",
  );
});

it("sin planes lo dice", async () => {
  renderWithContainer(<CustomPlansList />, { customPlans: new FakeCustomPlansRepository() });

  expect(await screen.findByText("Todavía no hay planes personalizados")).toBeInTheDocument();
});

it("si falla, deja reintentar", async () => {
  const customPlans = new FakeCustomPlansRepository({
    plans,
    errors: { list: [new AppError("RATE_LIMITED", 429)] },
  });
  const user = userEvent.setup();
  renderWithContainer(<CustomPlansList />, { customPlans });

  await user.click(await screen.findByRole("button", { name: "Reintentar" }));

  expect(await screen.findByRole("list", { name: "Planes personalizados" })).toBeInTheDocument();
});

describe("bandeja «Por autorizar» (politicas.md ADM-5, PER-8)", () => {
  const day = 86_400_000;
  const awaitingPlans = [
    awaitingCustomPlan({
      id: "reciente",
      name: "Running para Ana",
      awaitingSince: new Date(Date.now() - day - 3_600_000).toISOString(),
      student: { keyId: "k3", publicId: "ANA123", name: "Ana Pérez", email: "ana@correo.com" },
    }),
    awaitingCustomPlan({
      id: "viejo",
      name: "Boxeo para Luis",
      awaitingSince: new Date(Date.now() - 6 * day).toISOString(),
      student: { keyId: "k4", publicId: "LUIS99", name: "Luis Mora", email: "luis@correo.com" },
    }),
  ];

  it("muestra los que esperan, del que más lleva al que menos, y autoriza tras confirmar", async () => {
    const user = userEvent.setup();
    const customPlans = new FakeCustomPlansRepository({ plans: [...plans, ...awaitingPlans] });
    renderWithContainer(
      <>
        <CustomPlansList />
        <Toaster />
      </>,
      { customPlans },
    );

    const tray = await screen.findByRole("region", { name: /Por autorizar/ });
    const cards = await within(tray).findAllByRole("article");
    expect(cards.map((card) => card.getAttribute("aria-labelledby"))).toEqual([
      "autorizar-viejo",
      "autorizar-reciente",
    ]);
    expect(cards[0]).toHaveTextContent("Luis Mora · LUIS99");
    expect(cards[0]).toHaveTextContent("Espera hace 6 días");
    expect(cards[1]).toHaveTextContent("Espera hace 1 día");

    await user.click(within(cards[0]!).getByRole("button", { name: /Autorizar acceso/ }));
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Autorizar acceso" }),
    );

    expect(customPlans.callsTo("authorize")).toEqual([["viejo"]]);
    await waitFor(() => expect(within(tray).getAllByRole("article")).toHaveLength(1));
    // La tarjeta (y su botón) ya no está, pero el aviso sí llega.
    expect(
      await screen.findByText("Acceso autorizado: le avisamos a Luis Mora por correo."),
    ).toBeInTheDocument();
  });

  it("vacía, lo dice sin ocupar la página", async () => {
    renderWithContainer(<CustomPlansList />, {
      customPlans: new FakeCustomPlansRepository({ plans }),
    });

    expect(await screen.findByText(/No hay planes pagados esperando/)).toBeInTheDocument();
  });
});
