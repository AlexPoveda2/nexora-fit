import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeMediaEngine } from "@/test/fakes/fake-media-engine";
import { FakePlaybackRepository, samplePlayback } from "@/test/fakes/fake-playback-repository";
import { renderWithContainer } from "@/test/render";

import { VideoPlayer } from "./video-player";

beforeAll(() => {
  // jsdom no implementa la reproducción.
  HTMLMediaElement.prototype.play = jest.fn().mockResolvedValue(undefined);
});
beforeEach(() => jest.mocked(HTMLMediaElement.prototype.play).mockClear());

function setup({
  playback = new FakePlaybackRepository(),
  autoPlay = false,
}: { playback?: FakePlaybackRepository; autoPlay?: boolean } = {}) {
  const mediaEngine = new FakeMediaEngine();
  const user = userEvent.setup();
  const view = renderWithContainer(
    <VideoPlayer videoId="BOX-GOL-001" title="Golpe recto" autoPlay={autoPlay} />,
    { playback, mediaEngine },
  );
  return { user, playback, mediaEngine, ...view };
}

it("no pide la firma hasta que la persona pulsa ▶", async () => {
  const { user, playback, mediaEngine } = setup();

  expect(playback.requested).toEqual([]);
  await user.click(screen.getByRole("button", { name: "Reproducir Golpe recto" }));

  expect(await screen.findByLabelText("Golpe recto")).toBeInTheDocument();
  expect(playback.requested).toEqual(["BOX-GOL-001"]);
  expect(mediaEngine.active).toHaveLength(1);
  expect(mediaEngine.active[0]!.sources).toEqual(samplePlayback().sources);
  // Da play cuando la fuente cargó.
  expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
  mediaEngine.active[0]!.video.dispatchEvent(new Event("loadedmetadata"));
  expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
});

it("bloquea la descarga, el menú contextual y la imagen en imagen", async () => {
  setup({ autoPlay: true });

  const video = await screen.findByLabelText("Golpe recto");
  expect(video).toHaveAttribute("controlslist", expect.stringContaining("nodownload"));
  expect(video).toHaveAttribute("disablepictureinpicture");
  const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
  video.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
});

it("dibuja la marca de agua con el correo que manda la API, y la mueve cada 30 s", async () => {
  jest.useFakeTimers();
  try {
    const { container } = setup({ autoPlay: true });

    expect(await screen.findByText("laura@correo.com")).toBeInTheDocument();
    const mark = container.querySelector("[data-position]")!;
    expect(mark).toHaveAttribute("aria-hidden", "true");
    expect(mark).toHaveAttribute("data-position", "top-left");
    act(() => jest.advanceTimersByTime(30_000));
    expect(mark).toHaveAttribute("data-position", "bottom-right");
  } finally {
    jest.useRealTimers();
  }
});

it("la muestra gratis llega sin marca de agua", async () => {
  const playback = new FakePlaybackRepository({
    playback: (id) => samplePlayback(id, { watermark: null }),
  });
  const { container } = setup({ playback, autoPlay: true });

  await screen.findByLabelText("Golpe recto");
  expect(container.querySelector("[data-position]")).toBeNull();
});

it("si la API no lo deja ver, muestra el error en el mismo recuadro", async () => {
  const playback = new FakePlaybackRepository({ errors: [new AppError("NO_ACCESS", 403)] });
  setup({ playback, autoPlay: true });

  expect(await screen.findByRole("alert")).toHaveTextContent("No tienes acceso a este video.");
  // Repetir no cambia un 403: no se ofrece.
  expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
});

it("un video sin versión lista lo dice en vez de un error genérico", async () => {
  const playback = new FakePlaybackRepository({ errors: [new AppError("NOT_FOUND", 404)] });
  setup({ playback, autoPlay: true });

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Este video todavía no está disponible.",
  );
});

it("si la reproducción falla (firma vencida), «Reintentar» pide otra firma y vuelve a conectar", async () => {
  const { user, playback, mediaEngine } = setup({ autoPlay: true });
  await screen.findByLabelText("Golpe recto");

  act(() => mediaEngine.active[0]!.fail(new AppError("PLAYBACK_FAILED", 403)));
  expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos reproducir el video.");
  await user.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  await waitFor(() => expect(mediaEngine.attachments).toHaveLength(2));
  expect(playback.requested).toHaveLength(2);
  expect(mediaEngine.active).toHaveLength(1);
});

it("al desmontarse suelta la fuente", async () => {
  const { mediaEngine, unmount } = setup({ autoPlay: true });
  await screen.findByLabelText("Golpe recto");

  unmount();

  expect(mediaEngine.active).toHaveLength(0);
});

it("si al reintentar la API falla, muestra ese error sin volver a conectar la firma vieja", async () => {
  const playback = new FakePlaybackRepository({
    // Un 4xx no se reintenta solo (core/providers.tsx): p. ej. el acceso venció mientras miraba.
    errors: [undefined, new AppError("NO_ACCESS", 403)],
  });
  const { user, mediaEngine } = setup({ playback, autoPlay: true });
  await screen.findByLabelText("Golpe recto");

  act(() => mediaEngine.active[0]!.fail(new AppError("PLAYBACK_FAILED", 403)));
  await user.click(await screen.findByRole("button", { name: "Reintentar" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("No tienes acceso a este video.");
  expect(mediaEngine.attachments).toHaveLength(1);
});

it("un error de red sí se puede reintentar", async () => {
  // Las queries reintentan una vez los errores que no son 4xx (core/providers.tsx).
  const offline = new AppError("NETWORK_ERROR", 0);
  const playback = new FakePlaybackRepository({ errors: [offline, offline] });
  const { user, mediaEngine } = setup({ playback, autoPlay: true });

  await user.click(await screen.findByRole("button", { name: "Reintentar" }, { timeout: 3000 }));

  await waitFor(() => expect(mediaEngine.active).toHaveLength(1));
});

it("si la miniatura no carga, queda el fondo negro con ▶", () => {
  const { container } = renderWithContainer(
    <VideoPlayer
      videoId="BOX-GOL-001"
      title="Golpe recto"
      posterUrl="https://p.example/vencida.jpg"
    />,
  );
  const poster = container.querySelector("img")!;

  act(() => poster.dispatchEvent(new Event("error")));

  expect(container.querySelector("img")).toBeNull();
  expect(screen.getByRole("button", { name: "Reproducir Golpe recto" })).toBeInTheDocument();
});
