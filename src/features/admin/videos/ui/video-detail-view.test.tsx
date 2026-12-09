import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeMediaEngine } from "@/test/fakes/fake-media-engine";
import { FakePlaybackRepository } from "@/test/fakes/fake-playback-repository";
import { FakeVideosRepository, sampleDetail } from "@/test/fakes/fake-videos-repository";
import { mockRouter } from "@/test/next-navigation";
import { renderWithContainer } from "@/test/render";

import { stubPointerApis } from "./select-test-utils";
import { VideoDetailView } from "./video-detail-view";

beforeAll(stubPointerApis);

const unused = sampleDetail({
  id: "BOX-GUA-001",
  title: "Guardia alta",
  category: "GUA",
  usedIn: [],
});

function setup(videos = new FakeVideosRepository(), id = "BOX-GOL-001") {
  const user = userEvent.setup();
  renderWithContainer(<VideoDetailView id={id} />, { videos });
  return { user, videos };
}

it("muestra el estado, los datos y los planes donde se usa", async () => {
  setup();

  expect(await screen.findByRole("heading", { level: 1, name: "Golpe recto" })).toBeInTheDocument();
  expect(screen.getByText("BOX-GOL-001")).toBeInTheDocument();
  expect(screen.getByText("Listo")).toBeInTheDocument();
  expect(screen.getByText("Boxeo · Golpes")).toBeInTheDocument();
  expect(screen.getByText("1:35")).toBeInTheDocument();
  expect(screen.getByText("1 · 48,5 MB")).toBeInTheDocument();
  const plans = screen.getByRole("region", { name: "Dónde se usa" });
  expect(within(plans).getByText("Boxeo")).toBeInTheDocument();
});

it("un espacio viejo al final de la descripción no cuenta como cambio", async () => {
  const { user, videos } = setup(
    new FakeVideosRepository({
      details: { "BOX-GOL-001": sampleDetail({ description: "Golpe recto.\n" }) },
    }),
  );

  await user.click(await screen.findByRole("combobox", { name: "Nivel sugerido (opcional)" }));
  await user.click(await screen.findByRole("option", { name: "Intermedio" }));
  await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

  await waitFor(() =>
    expect(videos.updates[0]?.changes).toEqual({ suggestedLevel: "intermediate" }),
  );
});

it("guarda solo lo que cambió", async () => {
  const { user, videos } = setup();
  const title = await screen.findByLabelText("Título");

  await user.clear(title);
  await user.type(title, "Golpe recto largo");
  await user.click(screen.getByRole("combobox", { name: "Nivel sugerido (opcional)" }));
  await user.click(await screen.findByRole("option", { name: "Sin nivel" }));
  await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

  await waitFor(() =>
    expect(videos.updates).toEqual([
      { id: "BOX-GOL-001", changes: { title: "Golpe recto largo", suggestedLevel: null } },
    ]),
  );
  expect(
    await screen.findByRole("heading", { level: 1, name: "Golpe recto largo" }),
  ).toBeInTheDocument();
});

it("cambia la categoría dentro del mismo deporte", async () => {
  const { user, videos } = setup();

  await user.click(await screen.findByRole("combobox", { name: "Categoría" }));
  await user.click(await screen.findByRole("option", { name: "Guardia" }));
  await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

  await waitFor(() => expect(videos.updates[0]?.changes).toEqual({ category: "GUA" }));
  expect(screen.queryByRole("combobox", { name: "Deporte" })).not.toBeInTheDocument();
});

it("si guardar falla, el error queda junto al formulario", async () => {
  const { user } = setup(
    new FakeVideosRepository({ updateErrors: [new AppError("INVALID_VIDEO", 422)] }),
  );
  const title = await screen.findByLabelText("Título");

  await user.type(title, "!");
  await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

  expect(await screen.findByText("Revisa los datos del video.")).toBeInTheDocument();
  expect(title).toHaveValue("Golpe recto!");
});

it("no deja borrar un video que algún plan usa", async () => {
  setup();

  expect(await screen.findByRole("button", { name: "Borrar video" })).toBeDisabled();
  expect(screen.getByText(/quítalo de ahí antes de borrarlo/)).toBeInTheDocument();
});

it("borra con confirmación y vuelve a la lista", async () => {
  const videos = new FakeVideosRepository({ details: { [unused.id]: unused } });
  const { user } = setup(videos, unused.id);

  await user.click(await screen.findByRole("button", { name: "Borrar video" }));
  const dialog = await screen.findByRole("alertdialog", { name: "¿Borrar BOX-GUA-001?" });
  await user.click(within(dialog).getByRole("button", { name: "Borrar video" }));

  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/admin/videos"));
  expect(videos.removed).toEqual(["BOX-GUA-001"]);
});

it("si la API no deja borrar, el error queda en el diálogo y la página se pone al día", async () => {
  const videos = new FakeVideosRepository({
    details: { [unused.id]: unused },
    removeErrors: [new AppError("VIDEO_IN_USE", 409)],
  });
  const { user } = setup(videos, unused.id);
  await user.click(await screen.findByRole("button", { name: "Borrar video" }));
  const dialog = await screen.findByRole("alertdialog");
  const get = jest.spyOn(videos, "get");

  await user.click(within(dialog).getByRole("button", { name: "Borrar video" }));

  expect(
    await within(dialog).findByText(/Este video se usa en uno o más planes/),
  ).toBeInTheDocument();
  expect(mockRouter.replace).not.toHaveBeenCalled();
  // Un plan empezó a usarlo con la página abierta: se pide de nuevo para mostrar dónde.
  await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
});

it("un ID que no existe lo dice y lleva a la biblioteca", async () => {
  setup(new FakeVideosRepository(), "BOX-GOL-999");

  expect(await screen.findByText("Este video no existe")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ver la biblioteca" })).toHaveAttribute(
    "href",
    "/admin/videos",
  );
});

it("un video listo se puede ver en la vista previa, con el mismo reproductor del alumno", async () => {
  HTMLMediaElement.prototype.play = jest.fn().mockResolvedValue(undefined);
  const playback = new FakePlaybackRepository();
  const mediaEngine = new FakeMediaEngine();
  const user = userEvent.setup();
  renderWithContainer(<VideoDetailView id="BOX-GOL-001" />, { playback, mediaEngine });

  const preview = await screen.findByRole("region", { name: "Vista previa" });
  expect(playback.requested).toEqual([]);
  await user.click(within(preview).getByRole("button", { name: "Reproducir Golpe recto" }));

  expect(await within(preview).findByLabelText("Golpe recto")).toBeInTheDocument();
  expect(playback.requested).toEqual(["BOX-GOL-001"]);
  expect(mediaEngine.active).toHaveLength(1);
});

it("un video sin subir no tiene vista previa", async () => {
  const draft = sampleDetail({ id: "BOX-GUA-002", title: "Guardia baja", status: "draft" });
  setup(new FakeVideosRepository({ details: { [draft.id]: draft } }), "BOX-GUA-002");

  await screen.findByRole("heading", { level: 1, name: "Guardia baja" });
  expect(screen.queryByRole("region", { name: "Vista previa" })).not.toBeInTheDocument();
});
