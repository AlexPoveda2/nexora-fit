import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeKeysRepository, sampleKey } from "@/test/fakes/fake-keys-repository";
import { renderWithContainer } from "@/test/render";

import { KeySearch } from "./key-search";

const CODE = "NXF-7KQ4-P9DM";
const laura = sampleKey();
const pedro = sampleKey({
  id: "k-pedro",
  publicId: "PDR9X2",
  name: "Pedro Ruiz",
  email: "pedro@correo.com",
  active: false,
  expiresAt: null,
});

beforeEach(() => {
  window.scrollTo = jest.fn();
  window.history.replaceState(null, "", "/admin/alumnos");
});

function setup(
  keys = new FakeKeysRepository({ keys: [laura, pedro], codes: { [laura.id]: CODE } }),
) {
  const user = userEvent.setup();
  const view = renderWithContainer(<KeySearch />, { keys });
  return { user, keys, ...view };
}

/** jsdom no aplica los media queries: la tabla (desde md) y las tarjetas están en el DOM. */
const table = () => within(screen.getByRole("table"));

it("sin búsqueda lista a todos, con estado y vencimiento, y cada uno lleva a su detalle", async () => {
  const { keys } = setup();

  const row = (await screen.findAllByRole("link", { name: "Laura Gómez" }))[0]!;
  expect(row).toHaveAttribute("href", `/admin/alumnos/${laura.id}`);
  const lauraRow = table().getByRole("link", { name: "Laura Gómez" }).closest("tr")!;
  expect(lauraRow).toHaveTextContent("FRLAU2");
  expect(lauraRow).toHaveTextContent("Con acceso");
  expect(lauraRow).toHaveTextContent("30/11/2027");
  const pedroRow = table().getByRole("link", { name: "Pedro Ruiz" }).closest("tr")!;
  expect(pedroRow).toHaveTextContent("Sin acceso");
  expect(screen.getByText("1–2 de 2")).toBeInTheDocument();
  expect(keys.searchCalls[0]).toEqual({ query: { q: "", page: 1 }, pageSize: 20 });
});

it("busca por nombre o correo al dejar de escribir", async () => {
  const { user, keys } = setup();
  await screen.findAllByRole("link", { name: "Laura Gómez" });

  await user.type(screen.getByLabelText("Buscar"), "pedro");

  await waitFor(() =>
    expect(screen.queryByRole("link", { name: "Laura Gómez" })).not.toBeInTheDocument(),
  );
  expect(screen.getAllByRole("link", { name: "Pedro Ruiz" })).not.toHaveLength(0);
  expect(keys.searchCalls.at(-1)?.query).toEqual({ q: "pedro", page: 1 });
});

it("busca un código por POST y nunca lo pone en la URL", async () => {
  const { user, keys } = setup();
  await screen.findAllByRole("link", { name: "Laura Gómez" });

  await user.type(screen.getByLabelText("Buscar"), "nxf 7kq4 p9dm");

  expect(await screen.findByText("Es el alumno de ese código de acceso.")).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Pedro Ruiz" })).not.toBeInTheDocument();
  expect(keys.searchCalls.at(-1)?.query.q).toBe("nxf 7kq4 p9dm");
  expect(window.location.href).toBe("http://localhost/admin/alumnos");
  // El campo no deja que el navegador guarde lo escrito.
  expect(screen.getByLabelText("Buscar")).toHaveAttribute("autocomplete", "off");
});

it("un código que no es de nadie lo dice y ofrece ver a todos", async () => {
  const { user } = setup();
  await screen.findAllByRole("link", { name: "Laura Gómez" });

  await user.type(screen.getByLabelText("Buscar"), "NXF-2222-3333");

  expect(await screen.findByText("Ningún alumno tiene ese código")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Ver todos los alumnos" }));
  expect(screen.getByLabelText("Buscar")).toHaveValue("");
  expect(await screen.findAllByRole("link", { name: "Pedro Ruiz" })).not.toHaveLength(0);
});

it("no recuerda la búsqueda: al volver del detalle el buscador empieza vacío", async () => {
  const first = setup();
  await screen.findAllByRole("link", { name: "Laura Gómez" });
  await first.user.type(screen.getByLabelText("Buscar"), "pedro");
  await waitFor(() =>
    expect(screen.queryByRole("link", { name: "Laura Gómez" })).not.toBeInTheDocument(),
  );
  first.unmount();

  setup();

  expect(screen.getByLabelText("Buscar")).toHaveValue("");
  expect(await screen.findAllByRole("link", { name: "Laura Gómez" })).not.toHaveLength(0);
});

it("pagina de a 20 y vuelve arriba", async () => {
  const many = Array.from({ length: 25 }, (_, i) =>
    sampleKey({
      id: `k-${i}`,
      name: `Alumno ${String(i).padStart(2, "0")}`,
      email: `a${i}@correo.com`,
    }),
  );
  const { user, keys } = setup(new FakeKeysRepository({ keys: many }));
  await screen.findByText("1–20 de 25");

  await user.click(screen.getByRole("button", { name: "Siguiente" }));

  expect(await screen.findByText("21–25 de 25")).toBeInTheDocument();
  expect(keys.searchCalls.at(-1)?.query).toEqual({ q: "", page: 2 });
  expect(window.scrollTo).toHaveBeenCalledWith({ top: 0 });
});

it("si la búsqueda falla deja reintentar", async () => {
  const keys = new FakeKeysRepository({
    keys: [laura],
    errors: { search: [new AppError("RATE_LIMITED", 429)] },
  });
  const { user } = setup(keys);

  await user.click(await screen.findByRole("button", { name: "Reintentar" }));

  expect(await screen.findAllByRole("link", { name: "Laura Gómez" })).not.toHaveLength(0);
});

it("sin alumnos todavía", async () => {
  setup(new FakeKeysRepository());

  expect(await screen.findByText("Todavía no hay alumnos")).toBeInTheDocument();
});
