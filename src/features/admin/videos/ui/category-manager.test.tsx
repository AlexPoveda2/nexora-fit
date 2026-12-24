import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeVideosRepository } from "@/test/fakes/fake-videos-repository";
import { renderWithContainer } from "@/test/render";

import { CategoryManager } from "./category-manager";

function setup(videos = new FakeVideosRepository()) {
  const user = userEvent.setup();
  renderWithContainer(<CategoryManager />, { videos });
  return { user, videos };
}

it("lista las categorías de cada deporte con su código y orden", async () => {
  setup();

  const boxeo = await screen.findByRole("region", { name: /Boxeo/ });
  const items = within(boxeo).getAllByRole("listitem");
  expect(items.map((item) => item.textContent)).toEqual([
    expect.stringContaining("GOLGolpesOrden 1"),
    expect.stringContaining("GUAGuardiaOrden 2"),
  ]);
  expect(
    within(screen.getByRole("region", { name: /General/ })).getByText(
      "Todavía no tiene categorías.",
    ),
  ).toBeInTheDocument();
});

it("crea una categoría con el código en mayúsculas", async () => {
  const { user, videos } = setup();

  await user.click(await screen.findByRole("button", { name: "Nueva categoría de Boxeo" }));
  const dialog = await screen.findByRole("dialog", { name: "Nueva categoría de Boxeo" });
  await user.type(within(dialog).getByLabelText("Código"), "def");
  await user.type(within(dialog).getByLabelText("Nombre"), "Defensa");
  await user.click(within(dialog).getByRole("button", { name: "Crear categoría" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(videos.createdCategories).toEqual([
    { sport: "BOX", category: { code: "DEF", name: "Defensa", position: null } },
  ]);
});

it("valida el código y el orden antes de mandar", async () => {
  const { user, videos } = setup();

  await user.click(await screen.findByRole("button", { name: "Nueva categoría de Boxeo" }));
  const dialog = await screen.findByRole("dialog");
  await user.type(within(dialog).getByLabelText("Código"), "D1");
  await user.type(within(dialog).getByLabelText("Orden (opcional)"), "-3");
  await user.click(within(dialog).getByRole("button", { name: "Crear categoría" }));

  expect(await within(dialog).findByText(/El código son 3 letras/)).toBeInTheDocument();
  expect(within(dialog).getByText("Escribe el nombre.")).toBeInTheDocument();
  expect(within(dialog).getByText(/El orden es un número entero/)).toBeInTheDocument();
  expect(videos.createdCategories).toHaveLength(0);
});

it("un código repetido se marca en el campo", async () => {
  const { user } = setup(
    new FakeVideosRepository({ createCategoryErrors: [new AppError("CATEGORY_EXISTS", 409)] }),
  );

  await user.click(await screen.findByRole("button", { name: "Nueva categoría de Boxeo" }));
  const dialog = await screen.findByRole("dialog");
  await user.type(within(dialog).getByLabelText("Código"), "GOL");
  await user.type(within(dialog).getByLabelText("Nombre"), "Golpes 2");
  await user.click(within(dialog).getByRole("button", { name: "Crear categoría" }));

  expect(
    await within(dialog).findByText("Ese deporte ya tiene una categoría con ese código."),
  ).toBeInTheDocument();
  expect(within(dialog).getByLabelText("Código")).toHaveAttribute("aria-invalid", "true");
});

it("edita el nombre y el orden, sin tocar el código", async () => {
  const { user, videos } = setup();

  await user.click(await screen.findByRole("button", { name: "Editar Guardia" }));
  const dialog = await screen.findByRole("dialog", { name: "Editar Guardia" });
  expect(within(dialog).queryByLabelText("Código")).not.toBeInTheDocument();
  await user.clear(within(dialog).getByLabelText("Nombre"));
  await user.type(within(dialog).getByLabelText("Nombre"), "Guardia y defensa");
  await user.clear(within(dialog).getByLabelText("Orden"));
  await user.type(within(dialog).getByLabelText("Orden"), "0");
  await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

  await waitFor(() =>
    expect(videos.categoryUpdates).toEqual([
      {
        id: "0b6c7c43-8d4f-4a5e-9a0b-3c2d1e0f9a8b",
        changes: { name: "Guardia y defensa", position: 0 },
      },
    ]),
  );
});

describe("vista", () => {
  afterEach(() => window.localStorage.clear());

  it("empieza en cuadrícula, cambia a carrusel y lo recuerda", async () => {
    const { user } = setup();
    await screen.findByRole("region", { name: /Boxeo/ });
    const vista = within(screen.getByRole("group", { name: "Vista" }));
    expect(vista.getByRole("button", { name: "Cuadrícula" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.queryByRole("button", { name: "Deporte siguiente" })).not.toBeInTheDocument();

    await user.click(vista.getByRole("button", { name: "Carrusel" }));

    expect(vista.getByRole("button", { name: "Carrusel" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Deporte anterior" })).toBeDisabled();
    // Los mismos cuadros, con su «Nueva» y su lista.
    expect(screen.getByRole("region", { name: /Boxeo/ })).toBeInTheDocument();
    expect(window.localStorage.getItem("nxf:admin:categorias-vista")).toBe("carrusel");
  });

  it("abre en la vista guardada", async () => {
    window.localStorage.setItem("nxf:admin:categorias-vista", "carrusel");
    setup();

    expect(await screen.findByRole("button", { name: "Deporte siguiente" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Carrusel" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
