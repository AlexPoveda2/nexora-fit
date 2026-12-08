import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeVideosRepository } from "@/test/fakes/fake-videos-repository";
import { mockRouter } from "@/test/next-navigation";
import { renderWithContainer } from "@/test/render";

import { NewVideoView } from "./new-video-view";
import { stubPointerApis } from "./select-test-utils";

beforeAll(stubPointerApis);

function setup(videos = new FakeVideosRepository({ nextIds: { "BOX-GOL": "BOX-GOL-003" } })) {
  const user = userEvent.setup();
  renderWithContainer(<NewVideoView />, { videos });
  return { user, videos };
}

async function choose(user: ReturnType<typeof userEvent.setup>, label: string, option: string) {
  await user.click(await screen.findByRole("combobox", { name: label }));
  await user.click(await screen.findByRole("option", { name: option }));
}

it("sugiere el siguiente ID libre al elegir deporte y categoría, y registra", async () => {
  const { user, videos } = setup();
  await choose(user, "Deporte", "Boxeo");
  await choose(user, "Categoría", "Golpes");

  await waitFor(() => expect(screen.getByLabelText("ID")).toHaveValue("BOX-GOL-003"));
  await user.type(screen.getByLabelText("Título"), "Gancho");
  await choose(user, "Nivel sugerido (opcional)", "Intermedio");
  await user.click(screen.getByRole("button", { name: "Registrar video" }));

  await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith("/admin/videos/BOX-GOL-003"));
  expect(videos.registered).toEqual([
    {
      id: "BOX-GOL-003",
      title: "Gancho",
      description: "",
      sport: "BOX",
      category: "GOL",
      suggestedLevel: "intermediate",
    },
  ]);
});

it("cambia el ID sugerido con la categoría, salvo que se haya escrito a mano", async () => {
  const { user } = setup(
    new FakeVideosRepository({ nextIds: { "BOX-GOL": "BOX-GOL-003", "BOX-GUA": "BOX-GUA-002" } }),
  );
  await choose(user, "Deporte", "Boxeo");
  await choose(user, "Categoría", "Golpes");
  await waitFor(() => expect(screen.getByLabelText("ID")).toHaveValue("BOX-GOL-003"));

  await choose(user, "Categoría", "Guardia");
  await waitFor(() => expect(screen.getByLabelText("ID")).toHaveValue("BOX-GUA-002"));

  await user.clear(screen.getByLabelText("ID"));
  await user.type(screen.getByLabelText("ID"), "BOX-GUA-010");
  await choose(user, "Categoría", "Golpes");
  expect(screen.getByLabelText("ID")).toHaveValue("BOX-GUA-010");
});

it("valida el formato y el prefijo del ID antes de llamar a la API", async () => {
  const { user, videos } = setup();
  await choose(user, "Deporte", "Boxeo");
  await choose(user, "Categoría", "Golpes");
  await waitFor(() => expect(screen.getByLabelText("ID")).toHaveValue("BOX-GOL-003"));
  await user.type(screen.getByLabelText("Título"), "Gancho");

  await user.clear(screen.getByLabelText("ID"));
  await user.type(screen.getByLabelText("ID"), "BOX-GOL-3");
  await user.click(screen.getByRole("button", { name: "Registrar video" }));
  expect(await screen.findByText("El ID tiene la forma BOX-GOL-001.")).toBeInTheDocument();
  expect(screen.getByLabelText("ID")).toHaveFocus();

  await user.clear(screen.getByLabelText("ID"));
  await user.type(screen.getByLabelText("ID"), "box-gua-001");
  expect(
    await screen.findByText("El ID empieza por BOX-GOL- en esta categoría."),
  ).toBeInTheDocument();
  expect(videos.registered).toHaveLength(0);
});

it("pide los campos obligatorios", async () => {
  const { user } = setup();

  await user.click(await screen.findByRole("button", { name: "Registrar video" }));

  expect(await screen.findByText("Elige el deporte.")).toBeInTheDocument();
  expect(screen.getByText("Elige la categoría.")).toBeInTheDocument();
  expect(screen.getByText("Escribe el título.")).toBeInTheDocument();
});

it("si el ID ya existe lo marca en el campo y pide el siguiente libre", async () => {
  const videos = new FakeVideosRepository({
    nextIds: { "BOX-GOL": "BOX-GOL-003" },
    registerErrors: [new AppError("VIDEO_ID_TAKEN", 409)],
  });
  const { user } = setup(videos);
  await choose(user, "Deporte", "Boxeo");
  await choose(user, "Categoría", "Golpes");
  await waitFor(() => expect(screen.getByLabelText("ID")).toHaveValue("BOX-GOL-003"));
  await user.type(screen.getByLabelText("Título"), "Gancho");

  await user.click(screen.getByRole("button", { name: "Registrar video" }));

  expect(await screen.findByText(/Ya existe un video con ese ID/)).toBeInTheDocument();
  expect(screen.getByLabelText("ID")).toHaveAttribute("aria-invalid", "true");
  await waitFor(() => expect(videos.nextIdCalls.length).toBeGreaterThanOrEqual(2));
  expect(mockRouter.push).not.toHaveBeenCalled();
});

it("un deporte sin categorías lleva a crear una", async () => {
  const { user } = setup();

  await choose(user, "Deporte", "General");

  expect(screen.getByText(/Este deporte aún no tiene categorías/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Crear una" })).toHaveAttribute(
    "href",
    "/admin/videos/categorias",
  );
  expect(screen.getByRole("combobox", { name: "Categoría" })).toBeDisabled();
});
