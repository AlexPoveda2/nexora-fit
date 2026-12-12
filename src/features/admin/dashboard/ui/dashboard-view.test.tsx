import { focusManager } from "@tanstack/react-query";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import {
  FakeDashboardRepository,
  samplePayment,
  sampleSummary,
} from "@/test/fakes/fake-dashboard-repository";
import { renderWithContainer } from "@/test/render";

import { DashboardView } from "./dashboard-view";

afterEach(() => {
  jest.restoreAllMocks();
  focusManager.setFocused(undefined);
});

function setup(dashboard = new FakeDashboardRepository()) {
  const user = userEvent.setup();
  renderWithContainer(<DashboardView />, { dashboard });
  return { user, dashboard };
}

/** El texto de la tarjeta de un periodo («Hoy», «Esta semana», «Este mes»). */
async function tile(label: string) {
  const tiles = await screen.findAllByRole("listitem");
  const found = tiles.find((item) => within(item).queryByText(label, { exact: true }));
  if (!found) throw new Error(`sin tarjeta ${label}`);
  return found;
}

it("muestra lo vendido hoy, en la semana y en el mes, en COP y con la cantidad", async () => {
  setup();

  expect(await tile("Hoy")).toHaveTextContent(/\$\s240\.000.*2 ventas/);
  expect(await tile("Esta semana")).toHaveTextContent(/\$\s400\.000.*3 ventas/);
  expect(await tile("Este mes")).toHaveTextContent(/\$\s1\.920\.000.*12 ventas/);
});

it("cada periodo lleva a sus ventas aprobadas en la lista de órdenes", async () => {
  setup();

  expect(within(await tile("Hoy")).getByRole("link")).toHaveAttribute(
    "href",
    "/admin/ordenes?estado=approved&desde=2026-12-08&hasta=2026-12-08",
  );
  expect(within(await tile("Esta semana")).getByRole("link")).toHaveAttribute(
    "href",
    "/admin/ordenes?estado=approved&desde=2026-12-07&hasta=2026-12-13",
  );
  expect(within(await tile("Este mes")).getByRole("link")).toHaveAttribute(
    "href",
    "/admin/ordenes?estado=approved&desde=2026-12-01&hasta=2026-12-31",
  );
});

it("un periodo sin ventas dice «Sin ventas»", async () => {
  const summary = sampleSummary();
  setup(
    new FakeDashboardRepository({
      summary: { ...summary, today: { ...summary.today, count: 0, totalCop: 0 } },
    }),
  );

  expect(await tile("Hoy")).toHaveTextContent("Sin ventas");
});

it("muestra cuántos planes personalizados esperan autorización, con enlace a la bandeja", async () => {
  setup();

  const link = await screen.findByRole("link", { name: /Por autorizar · 2 planes/ });
  expect(link).toHaveAttribute("href", "/admin/personalizados#por-autorizar");
});

it("muestra los accesos directos vigentes con enlace a su lista", async () => {
  setup();

  const link = await screen.findByRole("link", { name: /Acceso directo · 5 vigentes/ });
  expect(link).toHaveAttribute("href", "/admin/acceso-directo");
});

it("lista los últimos pagos y cada uno lleva al detalle de su orden", async () => {
  setup(
    new FakeDashboardRepository({
      summary: sampleSummary({
        recentPayments: [
          samplePayment(),
          samplePayment({
            orderId: "o-vieja",
            reference: "NXF-OLD111",
            productName: null,
            name: null,
            email: "vieja@correo.com",
          }),
        ],
      }),
    }),
  );

  const cards = within(await screen.findByRole("list", { name: "Últimos pagos" }));
  const laura = cards.getByRole("link", { name: /Plan Boxeo/ });
  expect(laura).toHaveAttribute("href", "/admin/ordenes/22a640e1-9e14-480e-bcd3-63a0194b91f2");
  expect(laura).toHaveTextContent("Laura Gómez");
  expect(laura).toHaveTextContent("NXF-E2XRCM");
  // 19:30 UTC son las 2:30 p. m. en Colombia (el formato exacto lo decide Intl).
  expect(laura).toHaveTextContent(/2:30/);
  const old = cards.getByRole("link", { name: /NXF-OLD111/ });
  expect(old).toHaveTextContent("Producto borrado");
  expect(old).toHaveTextContent("vieja@correo.com");
  expect(screen.getByRole("link", { name: "Ver todas las ventas" })).toHaveAttribute(
    "href",
    "/admin/ordenes",
  );
});

it("sin pagos aprobados lo dice en vez de una lista vacía", async () => {
  setup(new FakeDashboardRepository({ summary: sampleSummary({ recentPayments: [] }) }));

  expect(await screen.findByText("Todavía no hay pagos")).toBeInTheDocument();
});

it("si la API falla muestra el error, no totales en cero, y deja reintentar", async () => {
  // Un 4xx no se reintenta solo: el error sale de una vez.
  const { user, dashboard } = setup(
    new FakeDashboardRepository({ errors: [new AppError("RATE_LIMITED", 429)] }),
  );

  expect(await screen.findByRole("alert")).toHaveTextContent("Demasiados intentos");
  expect(screen.queryByText(/\$\s0/)).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(await tile("Hoy")).toHaveTextContent("2 ventas");
  expect(dashboard.calls).toBe(2);
});

it("si falla al actualizar, conserva los totales que ya mostraba y avisa", async () => {
  const dashboard = new FakeDashboardRepository({
    errors: [undefined, new AppError("RATE_LIMITED", 429)],
  });
  setup(dashboard);
  expect(await tile("Hoy")).toHaveTextContent("2 ventas");

  // Vuelve a la pestaña 31 s después: los datos ya están viejos y se piden otra vez.
  const now = Date.now();
  jest.spyOn(Date, "now").mockReturnValue(now + 31_000);
  act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });

  expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos actualizar las ventas");
  expect(await tile("Hoy")).toHaveTextContent("2 ventas");
  expect(dashboard.calls).toBe(2);
});
