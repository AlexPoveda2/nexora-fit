import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeVideoUploader } from "@/test/fakes/fake-video-uploader";
import { FakeVideosRepository, sampleDetail } from "@/test/fakes/fake-videos-repository";
import { renderWithContainer } from "@/test/render";

import { VideoDetailView } from "./video-detail-view";

// En local no hay credenciales de Bunny (la API responde 503 a `upload`): la subida se prueba con el
// fake del puerto VideoUploader, que se comporta como TUS (progreso y reanudación).
const draft = sampleDetail({
  id: "BOX-GUA-001",
  title: "Guardia alta",
  category: "GUA",
  status: "draft",
  durationS: null,
  sizeMb: null,
  usedIn: [],
});
const video = new File([new Uint8Array(1000)], "guardia.mp4", { type: "video/mp4" });

function setup({
  uploader = new FakeVideoUploader(),
  videos = new FakeVideosRepository({ details: { [draft.id]: draft } }),
  id = draft.id,
  applyAccept = true,
} = {}) {
  const user = userEvent.setup({ applyAccept });
  const { container } = renderWithContainer(<VideoDetailView id={id} />, {
    videos,
    videoUploader: uploader,
  });
  const pick = async (file: File = video) => {
    await screen.findByRole("region", { name: "Archivo" });
    await user.upload(container.querySelector<HTMLInputElement>('input[type="file"]')!, file);
  };
  return { user, uploader, videos, pick };
}

function deferred() {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => (release = resolve));
  return { promise, release };
}

it("sube con progreso, pide no cerrar la pestaña y deja el video procesándose", async () => {
  const gate = deferred();
  const { pick, videos } = setup({ uploader: new FakeVideoUploader({ gate: gate.promise }) });
  expect(await screen.findByText("Todavía no tiene archivo.")).toBeInTheDocument();

  await pick();

  expect(await screen.findByText("Subiendo guardia.mp4")).toBeInTheDocument();
  expect(screen.getByText("50 %")).toBeInTheDocument();
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
  expect(screen.getByText("No cierres esta pestaña.")).toBeInTheDocument();
  const unload = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(unload);
  expect(unload.defaultPrevented).toBe(true);

  gate.release();

  expect(await screen.findByText(/Subido. Bunny lo está procesando/)).toBeInTheDocument();
  expect(screen.getByText("Procesando")).toBeInTheDocument();
  expect(videos.completedUploads).toEqual([{ id: "BOX-GUA-001", uploadId: expect.any(String) }]);
  const after = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(after);
  expect(after.defaultPrevented).toBe(false);
});

it("si se corta, «Reanudar» sigue desde donde quedó", async () => {
  const uploader = new FakeVideoUploader({ failAt: [400] });
  const { user, pick, videos } = setup({ uploader });

  await pick();

  expect(await screen.findByRole("alert")).toHaveTextContent("La subida se cortó");
  // A mitad no se muestra un porcentaje: el navegador cuenta lo enviado, no lo recibido.
  expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Reanudar" }));

  expect(await screen.findByText(/Subido. Bunny lo está procesando/)).toBeInTheDocument();
  expect(uploader.calls.map((call) => call.startedAt)).toEqual([0, 400]);
  expect(videos.startedUploads).toHaveLength(1);
});

it("sin credenciales de Bunny (503) lo dice y deja intentar de nuevo", async () => {
  const videos = new FakeVideosRepository({
    details: { [draft.id]: draft },
    startUploadErrors: [new AppError("VIDEO_PROVIDER_UNAVAILABLE", 503)],
  });
  const { user, pick, uploader } = setup({ videos });

  await pick();

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "El servicio de video no está disponible",
  );
  expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  expect(uploader.calls).toHaveLength(0);
  await user.click(screen.getByRole("button", { name: "Intentar de nuevo" }));
  expect(await screen.findByText(/Subido. Bunny lo está procesando/)).toBeInTheDocument();
});

it("un archivo que no es video no se sube", async () => {
  // Algunos celulares ignoran `accept`: el archivo llega igual y se revisa antes de subir.
  const { pick, videos } = setup({ applyAccept: false });

  await pick(new File(["hola"], "notas.txt", { type: "text/plain" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Elige un archivo de video");
  expect(screen.getByRole("button", { name: "Elegir otro archivo" })).toBeInTheDocument();
  expect(videos.startedUploads).toHaveLength(0);
});

it("un video listo se reemplaza con una versión nueva y sigue «Listo»", async () => {
  const ready = sampleDetail();
  const { pick } = setup({
    videos: new FakeVideosRepository({ details: { [ready.id]: ready } }),
    id: ready.id,
  });
  expect(
    await screen.findByRole("button", { name: "Subir una versión nueva" }),
  ).toBeInTheDocument();

  await pick();

  expect(await screen.findByText(/Hay una versión nueva en proceso/)).toBeInTheDocument();
  expect(screen.getByText("Listo")).toBeInTheDocument();
});

it("si solo falla la confirmación, reanudar no vuelve a subir el archivo", async () => {
  const uploader = new FakeVideoUploader();
  const videos = new FakeVideosRepository({
    details: { [draft.id]: draft },
    completeUploadErrors: [new AppError("NETWORK_ERROR", 0)],
  });
  const { user, pick } = setup({ uploader, videos });

  await pick();

  expect(
    await screen.findByText("El archivo llegó; falta confirmar la subida"),
  ).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Reanudar" }));
  await waitFor(() => expect(videos.completedUploads).toHaveLength(2));
  expect(uploader.calls).toHaveLength(1);
});

it("si el proveedor rechaza la subida, ofrece empezar de nuevo con otra firma", async () => {
  const uploader = new FakeVideoUploader({
    failAt: [500],
    errors: [undefined, new AppError("UPLOAD_FAILED", 401)],
  });
  const { user, pick, videos } = setup({ uploader });

  await pick();
  await user.click(await screen.findByRole("button", { name: "Reanudar" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Hay que empezarla de nuevo");
  expect(screen.queryByRole("button", { name: "Reanudar" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Empezar de nuevo" }));

  expect(await screen.findByText(/Subido\./)).toBeInTheDocument();
  expect(videos.startedUploads).toHaveLength(2);
});

it("salir de la página detiene la subida", async () => {
  const gate = deferred();
  const uploader = new FakeVideoUploader({ gate: gate.promise });
  const { pick, videos } = setup({ uploader });
  await pick();
  await screen.findByText("Subiendo guardia.mp4");

  cleanup();
  gate.release();

  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(videos.completedUploads).toHaveLength(0);
});
