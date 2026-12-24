import { focusManager } from "@tanstack/react-query";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import {
  FakeDashboardRepository,
  samplePayment,
  sampleReport,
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
  const name = await screen.findByText(label, { exact: true, selector: "p" });
  const found = name.closest("li");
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
  // Ni tarjetas de periodos en cero (el reporte, aparte, sí carga).
  expect(screen.queryByRole("link", { name: /^Hoy/ })).not.toBeInTheDocument();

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

describe("reporte", () => {
  /** El valor de un número del reporte («Ingresos», «Ventas»…), con su comparación. */
  async function kpi(label: string) {
    const term = await screen.findByText(label, { selector: "dt" });
    return term.parentElement!;
  }

  it("muestra ingresos, ventas, ticket promedio y alumnos nuevos de los últimos 30 días", async () => {
    const { dashboard } = setup();

    expect(await kpi("Ingresos")).toHaveTextContent(/\$\s490\.000.*\+25 %.*los 30 días anteriores/);
    expect(await kpi("Ventas")).toHaveTextContent(/4.*\+100 %/);
    expect(await kpi("Ticket promedio")).toHaveTextContent(/\$\s122\.500/);
    expect(await kpi("Alumnos nuevos")).toHaveTextContent(/3.*42 alumnos en total/);
    expect(dashboard.reportCalls).toEqual(["30d"]);
    expect(screen.getByRole("button", { name: "30 días" })).toHaveAttribute("aria-pressed", "true");
  });

  it("una baja va con el signo menos y sin ventas antes no compara", async () => {
    const report = sampleReport();
    setup(
      new FakeDashboardRepository({
        reports: {
          "30d": {
            ...report,
            previous: { ...report.previous, count: 0, totalCop: 0 },
            current: { ...report.current, count: 4, totalCop: 196000 },
          },
        },
      }),
    );

    expect(await kpi("Ingresos")).toHaveTextContent("Sin ventas antes");
    expect(await kpi("Ingresos")).not.toHaveTextContent("%");
  });

  it("al elegir 12 meses pide ese rango y lo compara con los 12 meses anteriores", async () => {
    const { user, dashboard } = setup();
    await kpi("Ingresos");

    await user.click(screen.getByRole("button", { name: "12 meses" }));

    expect(await kpi("Ingresos")).toHaveTextContent("los 12 meses anteriores");
    expect(screen.getByRole("button", { name: "12 meses" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(dashboard.reportCalls).toEqual(["30d", "12m"]);
  });

  it("la gráfica se recorre con las flechas y dice el monto de cada día", async () => {
    const { user } = setup();
    const chart = await screen.findByRole("img", { name: /Ingresos por día/ });
    const card = screen.getByRole("region", { name: "Ingresos en el tiempo" });
    const readout = () => card.querySelector('[aria-live="polite"]');
    expect(readout()).toHaveTextContent(/Todo el rango.*490\.000.*4 ventas/);

    // La primera flecha elige el último tramo (hoy, en curso); de ahí, un día por flecha.
    chart.focus();
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(readout()).toHaveTextContent(/7 dic.*\$\s0.*Sin ventas/);
    await user.keyboard("{ArrowLeft}");
    expect(readout()).toHaveTextContent(/6 dic.*240\.000.*1 venta/);

    await user.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
    expect(readout()).toHaveTextContent(/8 dic.*185\.000.*2 ventas · en curso/);
  });

  it("al cambiar de rango la gráfica vuelve a todo el rango, sin la barra elegida", async () => {
    const { user } = setup();
    const chart = await screen.findByRole("img", { name: /Ingresos por día/ });
    chart.focus();
    await user.keyboard("{ArrowLeft}{ArrowLeft}{ArrowLeft}");

    // Como un toque en el celular: la gráfica no pierde el foco al cambiar de rango.
    fireEvent.click(screen.getByRole("button", { name: "12 meses" }));

    await waitFor(async () =>
      expect(await kpi("Ingresos")).toHaveTextContent("los 12 meses anteriores"),
    );
    const card = screen.getByRole("region", { name: "Ingresos en el tiempo" });
    expect(card.querySelector('[aria-live="polite"]')).toHaveTextContent(/Todo el rango/);
  });

  it("deja la serie en una tabla para lectores de pantalla", async () => {
    setup();

    const table = await screen.findByRole("table", { name: "Ingresos por día" });
    expect(within(table).getAllByRole("row")).toHaveLength(31);
  });

  it("reparte por tipo de producto, producto, nivel, duración y estado de los pagos", async () => {
    setup();

    const byType = await screen.findByRole("list", { name: "Ventas por tipo de producto" });
    expect(within(byType).getAllByRole("listitem")[0]).toHaveTextContent(
      /Pack completo.*240\.000.*1 venta.*49 %/,
    );
    expect(screen.getByRole("list", { name: "Ventas por nivel" })).toHaveTextContent(
      /Básico.*Intermedio/,
    );
    expect(screen.getByRole("list", { name: "Ventas por duración" })).toHaveTextContent(
      /1 mes.*1 año/,
    );
    expect(screen.getByRole("list", { name: "Estado de los pagos" })).toHaveTextContent(
      /Aprobadas4Rechazadas1Vencidas sin pagar1/,
    );
    expect(screen.getByText("67 %")).toBeInTheDocument();
  });

  it("reparte por país y ciudad, con «Sin ubicación» y el crédito de DB-IP", async () => {
    setup();

    const countries = await screen.findByRole("list", { name: "Ventas por país" });
    expect(countries).toHaveTextContent(/Colombia.*410\.000.*3 ventas.*84 %/);
    expect(countries).toHaveTextContent(/Sin ubicación.*80\.000.*1 venta/);
    expect(screen.getByRole("list", { name: "Ciudades de Colombia" })).toHaveTextContent(
      /Bogotá.*305\.000.*Ciudad sin identificar/,
    );
    expect(screen.getByRole("link", { name: "IP Geolocation by DB-IP" })).toHaveAttribute(
      "href",
      "https://db-ip.com",
    );
  });

  it("si el reporte falla al actualizar, conserva lo que mostraba y avisa", async () => {
    const { dashboard } = setup();
    expect(await kpi("Ingresos")).toHaveTextContent("490.000");

    dashboard.reportError = new AppError("RATE_LIMITED", 429);
    const now = Date.now();
    jest.spyOn(Date, "now").mockReturnValue(now + 31_000);
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });

    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos actualizar el reporte");
    expect(await kpi("Ingresos")).toHaveTextContent("490.000");
  });

  it("si el reporte falla, los totales del día siguen y el reporte deja reintentar", async () => {
    setup(new FakeDashboardRepository({ reportError: new AppError("RATE_LIMITED", 429) }));

    expect(await tile("Hoy")).toHaveTextContent("2 ventas");
    expect(await screen.findByRole("alert")).toHaveTextContent("Demasiados intentos");
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
  });
});
