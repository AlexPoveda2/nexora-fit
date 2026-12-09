import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import {
  FakeCustomPlansRepository,
  sampleCustomPlan,
} from "@/test/fakes/fake-custom-plans-repository";
import { renderWithContainer } from "@/test/render";

import { CustomPlansList } from "./custom-plans-list";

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
