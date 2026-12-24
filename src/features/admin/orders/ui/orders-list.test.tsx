import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import {
  BOX_PRODUCT,
  FakeOrdersRepository,
  sampleOrder,
} from "@/test/fakes/fake-orders-repository";
import { mockNavigation } from "@/test/next-navigation";
import { renderWithContainer } from "@/test/render";

import { ordersListHref } from "./list-return";
import { OrdersList } from "./orders-list";

// Radix Select usa APIs de puntero y scroll que jsdom no trae.
beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => undefined;
  Element.prototype.scrollIntoView ??= () => undefined;
});

beforeEach(() => {
  window.history.replaceState(null, "", "/admin/ordenes");
});

const laura = sampleOrder();
const pedro = sampleOrder({
  id: "o-pedro",
  reference: "NXF-PEDRO1",
  status: "pending",
  name: "Pedro Ruiz",
  email: "pedro@correo.com",
  approvedAt: null,
  amountMismatch: true,
  level: "intermediate",
});

function setup(orders = new FakeOrdersRepository({ orders: [laura, pedro] }), search = "") {
  mockNavigation.pathname = "/admin/ordenes";
  mockNavigation.searchParams = new URLSearchParams(search);
  const user = userEvent.setup();
  renderWithContainer(<OrdersList />, { orders });
  return { user, orders };
}

/** jsdom no aplica los media queries: la tabla (desde md) y las tarjetas están en el DOM. */
const table = () => within(screen.getByRole("table"));

it("lista las órdenes con referencia, alumno, producto, estado y monto, y enlaza al detalle", async () => {
  setup();

  const link = await screen.findAllByRole("link", { name: "NXF-ABAHT4" });
  expect(link[0]).toHaveAttribute("href", `/admin/ordenes/${laura.id}`);
  const row = table().getByRole("link", { name: "NXF-ABAHT4" }).closest("tr")!;
  expect(row).toHaveTextContent("Laura Gómez");
  expect(row).toHaveTextContent("Plan Boxeo");
  expect(row).toHaveTextContent("Aprobada");
  expect(row).toHaveTextContent(/\$\s160\.000/);
  const pedroRow = table().getByRole("link", { name: "NXF-PEDRO1" }).closest("tr")!;
  expect(pedroRow).toHaveTextContent("Pendiente");
  expect(pedroRow).toHaveTextContent("Revisar monto");
  // El nivel comprado va junto al producto (NIV-1); sin nivel, solo el producto.
  expect(pedroRow).toHaveTextContent("Plan Boxeo · Intermedio");
  expect(row).not.toHaveTextContent("·");
  expect(screen.getByText("1–2 de 2")).toBeInTheDocument();
});

it("arranca con los filtros de la URL (p. ej. las ventas de hoy desde el inicio)", async () => {
  const { orders } = setup(undefined, "estado=approved&desde=2026-12-08&hasta=2026-12-08");

  await screen.findAllByRole("link", { name: "NXF-ABAHT4" });

  expect(orders.listCalls[0]?.filters).toMatchObject({
    status: "approved",
    from: "2026-12-08",
    to: "2026-12-08",
    page: 1,
  });
  expect(screen.queryByRole("link", { name: "NXF-PEDRO1" })).not.toBeInTheDocument();
});

it("filtra por estado y producto, y lo escribe en la URL", async () => {
  const { user, orders } = setup();
  await screen.findAllByRole("link", { name: "NXF-ABAHT4" });

  await user.click(screen.getByRole("combobox", { name: "Estado" }));
  await user.click(screen.getByRole("option", { name: "Pendiente" }));
  await user.click(screen.getByRole("combobox", { name: "Producto" }));
  await user.click(screen.getByRole("option", { name: "Plan Boxeo" }));

  await waitFor(() =>
    expect(orders.listCalls.at(-1)?.filters).toMatchObject({
      status: "pending",
      productId: BOX_PRODUCT.id,
    }),
  );
  expect(window.location.search).toBe(`?estado=pending&producto=${BOX_PRODUCT.id}`);
  // «‹ Ventas» en el detalle vuelve a la lista así filtrada.
  expect(ordersListHref()).toBe(`/admin/ordenes?estado=pending&producto=${BOX_PRODUCT.id}`);
  expect(await screen.findAllByRole("link", { name: "NXF-PEDRO1" })).not.toHaveLength(0);
  expect(screen.queryByRole("link", { name: "NXF-ABAHT4" })).not.toBeInTheDocument();
});

it("filtra por fechas de Colombia", async () => {
  const { user, orders } = setup();
  await screen.findAllByRole("link", { name: "NXF-ABAHT4" });

  await user.type(screen.getByLabelText("Desde"), "2026-12-01");
  await user.type(screen.getByLabelText("Hasta"), "2026-12-08");

  await waitFor(() =>
    expect(orders.listCalls.at(-1)?.filters).toMatchObject({
      from: "2026-12-01",
      to: "2026-12-08",
    }),
  );
});

it("busca por referencia, correo o nombre", async () => {
  const { user, orders } = setup();
  await screen.findAllByRole("link", { name: "NXF-ABAHT4" });

  await user.type(screen.getByLabelText("Buscar"), "pedro@");

  await waitFor(() => expect(orders.listCalls.at(-1)?.filters.q).toBe("pedro@"));
  expect(window.location.search).toBe("?q=pedro%40");
});

it("no busca un código de acceso: no va a la URL ni a la API, y ofrece Alumnos", async () => {
  const { user, orders } = setup();
  await screen.findAllByRole("link", { name: "NXF-ABAHT4" });
  const calls = orders.listCalls.length;

  await user.type(screen.getByLabelText("Buscar"), "NXF-7KQ4-P9DM");

  expect(await screen.findByRole("alert")).toHaveTextContent("Eso parece un código de acceso");
  expect(screen.getByRole("link", { name: "Búscalo en Alumnos" })).toHaveAttribute(
    "href",
    "/admin/alumnos",
  );
  await new Promise((resolve) => setTimeout(resolve, 400));
  expect(orders.listCalls.slice(calls).map((c) => c.filters.q)).not.toContain("NXF-7KQ4-P9DM");
  expect(window.location.search).not.toContain("7KQ4");
});

// #178: un pedazo del código, escrito con una pausa o pegado por partes, tampoco va a la URL.
it.each([
  ["a medias", "NXF-7KQ4-P9"],
  ["en minúsculas", "nxf-7kq4-p9"],
  ["con espacios", "NXF 7KQ4 P9"],
  ["sin prefijo", "7kq4-p9"],
])("un código %s se busca, pero no va a la URL ni al enlace de vuelta", async (_, text) => {
  const { user, orders } = setup();
  await screen.findAllByRole("link", { name: "NXF-ABAHT4" });

  await user.type(screen.getByLabelText("Buscar"), text);

  await waitFor(() => expect(orders.listCalls.at(-1)?.filters.q).toBe(text));
  expect(window.location.search).toBe("");
  expect(ordersListHref()).toBe("/admin/ordenes");
});

it("un código que se termina de escribir por partes no borra el campo y muestra el aviso", async () => {
  const { user, orders } = setup();
  await screen.findAllByRole("link", { name: "NXF-ABAHT4" });
  await user.type(screen.getByLabelText("Buscar"), "NXF-7KQ4-P9D");
  await waitFor(() => expect(orders.listCalls.at(-1)?.filters.q).toBe("NXF-7KQ4-P9D"));

  await user.type(screen.getByLabelText("Buscar"), "M");

  expect(await screen.findByRole("alert")).toHaveTextContent("Eso parece un código de acceso");
  // Vuelve la lista completa (de la caché) y el campo conserva lo escrito.
  expect(await screen.findAllByRole("link", { name: "NXF-ABAHT4" })).not.toHaveLength(0);
  await new Promise((resolve) => setTimeout(resolve, 400));
  expect(screen.getByLabelText("Buscar")).toHaveValue("NXF-7KQ4-P9DM");
  expect(window.location.search).toBe("");
});

it("con un código a medias en la búsqueda, los demás filtros sí van a la URL", async () => {
  const { user, orders } = setup();
  await screen.findAllByRole("link", { name: "NXF-ABAHT4" });
  await user.type(screen.getByLabelText("Buscar"), "NXF-7KQ4");
  await waitFor(() => expect(orders.listCalls.at(-1)?.filters.q).toBe("NXF-7KQ4"));

  await user.type(screen.getByLabelText("Desde"), "2026-12-01");

  await waitFor(() =>
    expect(orders.listCalls.at(-1)?.filters).toMatchObject({ q: "NXF-7KQ4", from: "2026-12-01" }),
  );
  expect(window.location.search).toBe("?desde=2026-12-01");
  expect(ordersListHref()).toBe("/admin/ordenes?desde=2026-12-01");
});

it("con un código a medias en la búsqueda, la página tampoco va a la URL", async () => {
  const many = Array.from({ length: 25 }, (_, i) =>
    sampleOrder({ id: `o-${i}`, reference: `NXF-ORD${String(i).padStart(3, "0")}` }),
  );
  const { user, orders } = setup(new FakeOrdersRepository({ orders: many }));
  await screen.findByText("1–20 de 25");
  await user.type(screen.getByLabelText("Buscar"), "NXF-");
  await waitFor(() => expect(orders.listCalls.at(-1)?.filters.q).toBe("NXF-"));

  await user.click(screen.getByRole("button", { name: /Siguiente/ }));

  expect(await screen.findByText("21–25 de 25")).toBeInTheDocument();
  expect(orders.listCalls.at(-1)?.filters).toMatchObject({ q: "NXF-", page: 2 });
  expect(window.location.search).toBe("");
  expect(ordersListHref()).toBe("/admin/ordenes");
});

it("una referencia (empieza por NXF, como el código) se busca sin ir a la URL", async () => {
  const { user, orders } = setup();
  await screen.findAllByRole("link", { name: "NXF-ABAHT4" });

  await user.type(screen.getByLabelText("Buscar"), "NXF-ABAHT4");

  await waitFor(() => expect(orders.listCalls.at(-1)?.filters.q).toBe("NXF-ABAHT4"));
  expect(screen.queryByRole("link", { name: "NXF-PEDRO1" })).not.toBeInTheDocument();
  expect(screen.queryByText(/Eso parece un código/)).not.toBeInTheDocument();
  expect(window.location.search).toBe("");
});

it("busca nombres de 8 letras aunque usen solo letras del código (Fernanda)", async () => {
  const { user, orders } = setup();
  await screen.findAllByRole("link", { name: "NXF-ABAHT4" });

  await user.type(screen.getByLabelText("Buscar"), "Fernanda");

  await waitFor(() => expect(orders.listCalls.at(-1)?.filters.q).toBe("Fernanda"));
  expect(screen.queryByText(/Eso parece un código/)).not.toBeInTheDocument();
});

it("al cambiar una búsqueda por un código, la lista deja de filtrar por la anterior", async () => {
  const { user, orders } = setup();
  await screen.findAllByRole("link", { name: "NXF-ABAHT4" });
  await user.type(screen.getByLabelText("Buscar"), "pedro");
  await waitFor(() => expect(orders.listCalls.at(-1)?.filters.q).toBe("pedro"));
  await waitFor(() =>
    expect(screen.queryByRole("link", { name: "NXF-ABAHT4" })).not.toBeInTheDocument(),
  );

  await user.clear(screen.getByLabelText("Buscar"));
  await user.type(screen.getByLabelText("Buscar"), "NXF-7KQ4-P9DM");

  // Vuelve la lista completa (sale de la caché, sin pedir el código a la API).
  expect(await screen.findAllByRole("link", { name: "NXF-ABAHT4" })).not.toHaveLength(0);
  expect(window.location.search).toBe("");
  expect(orders.listCalls.map((call) => call.filters.q)).not.toContain("NXF-7KQ4-P9DM");
});

it("un código pegado en la URL se descarta", async () => {
  const { orders } = setup(undefined, "q=NXF-7KQ4-P9DM");

  await screen.findAllByRole("link", { name: "NXF-ABAHT4" });

  expect(orders.listCalls[0]?.filters.q).toBe("");
  expect(window.location.search).toBe("");
});

it("un código a medias que llega en la URL se busca, pero sale de la URL", async () => {
  const { orders } = setup(undefined, "q=nxf-7kq4-p9&estado=approved");

  await waitFor(() =>
    expect(orders.listCalls[0]?.filters).toMatchObject({ q: "nxf-7kq4-p9", status: "approved" }),
  );
  expect(screen.getByLabelText("Buscar")).toHaveValue("nxf-7kq4-p9");
  await waitFor(() => expect(window.location.search).toBe("?estado=approved"));
});

it("sin resultados ofrece ver todas, y avisa si el rango de fechas está al revés", async () => {
  const { user } = setup(undefined, "desde=2026-12-09&hasta=2026-12-01&estado=voided");

  expect(await screen.findByText("Ninguna orden coincide")).toBeInTheDocument();
  expect(screen.getByText("La fecha «Desde» es posterior a «Hasta».")).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Ver todas las órdenes" }));

  expect(await screen.findAllByRole("link", { name: "NXF-ABAHT4" })).not.toHaveLength(0);
});

it("pagina de 20 en 20", async () => {
  const many = Array.from({ length: 25 }, (_, i) =>
    sampleOrder({ id: `o-${i}`, reference: `NXF-ORD${String(i).padStart(3, "0")}` }),
  );
  const { user, orders } = setup(new FakeOrdersRepository({ orders: many }));
  expect(await screen.findByText("1–20 de 25")).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: /Siguiente/ }));

  expect(await screen.findByText("21–25 de 25")).toBeInTheDocument();
  expect(orders.listCalls.at(-1)?.filters.page).toBe(2);
  expect(window.location.search).toBe("?pagina=2");
});

it("si la API falla muestra el error y deja reintentar", async () => {
  const { user } = setup(
    new FakeOrdersRepository({
      orders: [laura],
      errors: { list: [new AppError("RATE_LIMITED", 429)] },
    }),
  );

  expect(await screen.findByRole("alert")).toHaveTextContent("Demasiados intentos");
  await user.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(await screen.findAllByRole("link", { name: "NXF-ABAHT4" })).not.toHaveLength(0);
});

it("sin órdenes lo dice", async () => {
  setup(new FakeOrdersRepository());

  expect(await screen.findByText("Todavía no hay órdenes")).toBeInTheDocument();
});
