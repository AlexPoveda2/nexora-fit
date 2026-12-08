import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import {
  FakeVideosRepository,
  sampleVideo,
  sampleVideos,
} from "@/test/fakes/fake-videos-repository";
import { mockNavigation } from "@/test/next-navigation";
import { renderWithContainer } from "@/test/render";

import { VideosLibrary } from "./videos-library";

// Radix Select usa APIs de puntero y scroll que jsdom no trae.
beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => undefined;
  Element.prototype.scrollIntoView ??= () => undefined;
});

beforeEach(() => {
  window.scrollTo = jest.fn();
  window.history.replaceState(null, "", "/admin/videos");
});

function setup(videos = new FakeVideosRepository(), search = "") {
  mockNavigation.pathname = "/admin/videos";
  mockNavigation.searchParams = new URLSearchParams(search);
  const user = userEvent.setup();
  const { rerender } = renderWithContainer(<VideosLibrary />, { videos });
  return { user, videos, rerender };
}

/** jsdom no aplica los media queries: la tabla (desde md) y las tarjetas están en el DOM. */
function table() {
  return screen.getByRole("table");
}

function rowIds() {
  return within(table())
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0]!.textContent);
}

it("muestra la biblioteca con nombres de deporte y categoría, nivel, duración y estado", async () => {
  setup();

  const row = (await within(await screen.findByRole("table")).findByText("BOX-GOL-001")).closest(
    "tr",
  )!;
  expect(within(row).getByText("Golpe recto")).toBeInTheDocument();
  expect(within(row).getByText("Boxeo · Golpes")).toBeInTheDocument();
  expect(within(row).getByText("Básico")).toBeInTheDocument();
  expect(within(row).getByText("1:35")).toBeInTheDocument();
  expect(within(row).getByText("Listo")).toBeInTheDocument();
  expect(screen.getByText("1–3 de 3")).toBeInTheDocument();
});

it("en celular cada video es una tarjeta con el ID y la insignia de estado", async () => {
  setup();

  const cards = within(await screen.findByRole("list", { name: "Videos" })).getAllByRole(
    "listitem",
  );
  expect(cards).toHaveLength(3);
  expect(within(cards[1]!).getByText("BOX-GUA-001")).toBeInTheDocument();
  expect(within(cards[1]!).getByText("Sin subir")).toBeInTheDocument();
  expect(within(cards[2]!).getByText("Procesando")).toBeInTheDocument();
});

it("busca por ID o título cuando se deja de escribir y lo guarda en la URL", async () => {
  const { user, videos } = setup();
  await screen.findByRole("table");

  await user.type(screen.getByLabelText("Buscar"), "austra");

  await waitFor(() => expect(rowIds()).toEqual(["CAL-FUN-001"]));
  // Una sola consulta por la búsqueda, no una por letra.
  expect(videos.listCalls.map(({ filters }) => filters.q)).toEqual(["", "austra"]);
  expect(window.location.search).toBe("?q=austra");
});

it("filtra por deporte y categoría, y la categoría depende del deporte", async () => {
  const { user, videos } = setup();
  await screen.findByRole("table");
  const [categoryTrigger] = screen.getAllByRole("combobox", { name: "Categoría" });
  expect(categoryTrigger).toBeDisabled();

  await user.click(screen.getAllByRole("combobox", { name: "Deporte" })[0]!);
  await user.click(await screen.findByRole("option", { name: "Boxeo" }));
  await waitFor(() => expect(rowIds()).toEqual(["BOX-GOL-001", "BOX-GUA-001"]));

  await user.click(screen.getAllByRole("combobox", { name: "Categoría" })[0]!);
  await user.click(await screen.findByRole("option", { name: "Guardia" }));

  await waitFor(() => expect(rowIds()).toEqual(["BOX-GUA-001"]));
  expect(videos.listCalls.at(-1)!.filters).toMatchObject({ sport: "BOX", category: "GUA" });
  expect(window.location.search).toBe("?deporte=BOX&categoria=GUA");
});

it("filtra por estado", async () => {
  const { user } = setup();
  await screen.findByRole("table");

  await user.click(screen.getAllByRole("combobox", { name: "Estado" })[0]!);
  await user.click(await screen.findByRole("option", { name: "Procesando" }));

  await waitFor(() => expect(rowIds()).toEqual(["CAL-FUN-001"]));
});

it("arranca con los filtros de la URL y cuenta los puestos en «Filtros (n)»", async () => {
  const { videos } = setup(new FakeVideosRepository(), "deporte=BOX&estado=draft");

  await waitFor(() => expect(rowIds()).toEqual(["BOX-GUA-001"]));
  expect(videos.listCalls[0]!.filters).toMatchObject({ sport: "BOX", status: "draft" });
  expect(screen.getByRole("button", { name: /Filtros \(2\)/ })).toBeInTheDocument();
});

it("pasa de página y vuelve arriba", async () => {
  const many = Array.from({ length: 25 }, (_, index) =>
    sampleVideo({
      id: `BOX-GOL-${String(index + 1).padStart(3, "0")}`,
      title: `Video ${index + 1}`,
    }),
  );
  const { user } = setup(new FakeVideosRepository({ videos: many }));
  expect(await screen.findByText("1–20 de 25")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Anterior" })).toBeDisabled();

  await user.click(screen.getByRole("button", { name: "Siguiente" }));

  expect(await screen.findByText("21–25 de 25")).toBeInTheDocument();
  expect(rowIds()[0]).toBe("BOX-GOL-021");
  expect(screen.getByRole("button", { name: "Siguiente" })).toBeDisabled();
  expect(window.scrollTo).toHaveBeenCalled();
  expect(window.location.search).toBe("?pagina=2");
});

it("sin resultados con filtros, ofrece ver todos", async () => {
  const { user } = setup(new FakeVideosRepository(), "q=nada");

  expect(await screen.findByText("Ningún video coincide")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Ver todos los videos" }));

  await waitFor(() => expect(rowIds()).toHaveLength(sampleVideos.length));
  expect(screen.getByLabelText("Buscar")).toHaveValue("");
});

it("con la biblioteca vacía lo dice sin ofrecer quitar filtros", async () => {
  setup(new FakeVideosRepository({ videos: [] }));

  expect(await screen.findByText("Todavía no hay videos")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Ver todos los videos" })).not.toBeInTheDocument();
});

it("si la lista falla muestra el error y deja reintentar", async () => {
  // 403: los 4xx no se reintentan solos, el error se ve enseguida.
  const { user } = setup(
    new FakeVideosRepository({ listErrors: [new AppError("FORBIDDEN", 403)] }),
  );

  expect(await screen.findByRole("alert")).toHaveTextContent("Algo salió mal");
  await user.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(await screen.findByRole("table")).toBeInTheDocument();
});

it("una página que ya no existe ofrece volver a la primera", async () => {
  const { user } = setup(new FakeVideosRepository(), "pagina=5");

  expect(await screen.findByText("Esta página ya no tiene videos")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Ir a la primera página" }));

  await waitFor(() => expect(rowIds()).toHaveLength(sampleVideos.length));
});

it("no se come el espacio que se escribe después de una pausa", async () => {
  const { user } = setup();
  await screen.findByRole("table");
  const search = screen.getByLabelText("Buscar");

  await user.type(search, "golpe ");
  await waitFor(() => expect(rowIds()).toEqual(["BOX-GOL-001"]));
  await user.type(search, "recto");

  expect(search).toHaveValue("golpe recto");
});

it("sigue a la URL si cambia sin desmontar la página (el enlace «Videos» de la navegación)", async () => {
  const { rerender } = setup(new FakeVideosRepository(), "deporte=CAL");
  await waitFor(() => expect(rowIds()).toEqual(["CAL-FUN-001"]));

  mockNavigation.searchParams = new URLSearchParams();
  rerender(<VideosLibrary />);

  await waitFor(() => expect(rowIds()).toHaveLength(sampleVideos.length));
  expect(screen.getByRole("button", { name: "Filtros" })).toBeInTheDocument();
});

it("si los deportes no cargan lo avisa y muestra el código del filtro puesto", async () => {
  setup(new FakeVideosRepository({ sports: new AppError("FORBIDDEN", 403) }), "deporte=BOX");

  expect(
    await screen.findByText("No pudimos cargar los deportes para los filtros."),
  ).toBeInTheDocument();
  expect(screen.getAllByRole("combobox", { name: "Deporte" })[0]).toHaveTextContent("BOX");
  expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
});
