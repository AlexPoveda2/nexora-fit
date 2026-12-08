import { AppError } from "@/shared/domain/errors";
import { FakeVideoUploader, sampleTicket } from "@/test/fakes/fake-video-uploader";
import { FakeVideosRepository } from "@/test/fakes/fake-videos-repository";

import { newUploadAttempt, uploadVideo } from "./upload-video";

const NOW = new Date("2026-12-08T15:00:00Z");
const file = new File([new Uint8Array(1000)], "gancho.mp4", { type: "video/mp4" });

function setup(
  uploader = new FakeVideoUploader(),
  videos = new FakeVideosRepository({ ticket: sampleTicket() }),
) {
  const attempt = newUploadAttempt();
  const progress: number[] = [];
  const run = (now = NOW) =>
    uploadVideo(
      { videos, uploader },
      {
        videoId: "BOX-GOL-001",
        file,
        attempt,
        now,
        onProgress: ({ bytesSent }) => progress.push(bytesSent),
      },
    );
  return { videos, uploader, attempt, progress, run };
}

describe("uploadVideo", () => {
  it("pide la firma, sube con progreso y confirma la subida", async () => {
    const { videos, uploader, progress, run } = setup();

    const video = await run();

    expect(videos.startedUploads).toEqual(["BOX-GOL-001"]);
    expect(uploader.calls).toHaveLength(1);
    expect(uploader.calls[0]!.ticket.uploadId).toBe(sampleTicket().uploadId);
    expect(progress.at(-1)).toBe(1000);
    expect(videos.completedUploads).toEqual([
      { id: "BOX-GOL-001", uploadId: sampleTicket().uploadId },
    ]);
    // Era un video listo: es un reemplazo, sigue «Listo» con la versión nueva procesándose.
    expect(video).toMatchObject({ status: "ready", uploadStatus: "processing" });
  });

  it("no pide la firma si el archivo no es un video", async () => {
    const videos = new FakeVideosRepository();
    const text = new File(["hola"], "notas.txt", { type: "text/plain" });

    await expect(
      uploadVideo(
        { videos, uploader: new FakeVideoUploader() },
        {
          videoId: "BOX-GOL-001",
          file: text,
          attempt: newUploadAttempt(),
          now: NOW,
          onProgress: () => {},
        },
      ),
    ).rejects.toMatchObject({ code: "INVALID_VIDEO_FILE" });
    expect(videos.startedUploads).toHaveLength(0);
  });

  it("reanuda con la misma firma desde donde se cortó", async () => {
    const uploader = new FakeVideoUploader({ failAt: [400] });
    const { videos, progress, run } = setup(uploader);

    await expect(run()).rejects.toMatchObject({ code: "UPLOAD_FAILED" });
    await run();

    expect(videos.startedUploads).toHaveLength(1);
    expect(uploader.calls.map((call) => call.startedAt)).toEqual([0, 400]);
    expect(progress.at(-1)).toBe(1000);
    expect(videos.completedUploads).toHaveLength(1);
  });

  it("pide otra firma si la anterior está por vencer", async () => {
    const uploader = new FakeVideoUploader({ failAt: [400] });
    const { videos, run } = setup(uploader);

    await expect(run()).rejects.toMatchObject({ code: "UPLOAD_FAILED" });
    await run(new Date(NOW.getTime() + 4 * 60 * 60_000));

    expect(videos.startedUploads).toHaveLength(2);
  });

  it("pide otra firma si el proveedor rechazó la subida", async () => {
    const uploader = new FakeVideoUploader({ errors: [new AppError("UPLOAD_FAILED", 403)] });
    const { videos, run } = setup(uploader);

    await expect(run()).rejects.toMatchObject({ code: "UPLOAD_REJECTED", status: 403 });
    await run();

    expect(videos.startedUploads).toHaveLength(2);
  });

  it("si solo falló la confirmación, reanudar no vuelve a subir", async () => {
    const videos = new FakeVideosRepository({
      completeUploadErrors: [new AppError("NETWORK_ERROR", 0)],
      ticket: sampleTicket(),
    });
    const { uploader, run } = setup(new FakeVideoUploader(), videos);

    await expect(run()).rejects.toMatchObject({ code: "NETWORK_ERROR" });
    await run();

    expect(uploader.calls).toHaveLength(1);
    expect(videos.completedUploads).toHaveLength(2);
  });

  it("sin credenciales de Bunny la API responde 503 y no se sube nada", async () => {
    const videos = new FakeVideosRepository({
      startUploadErrors: [new AppError("VIDEO_PROVIDER_UNAVAILABLE", 503)],
    });
    const { uploader, run } = setup(new FakeVideoUploader(), videos);

    await expect(run()).rejects.toMatchObject({ code: "VIDEO_PROVIDER_UNAVAILABLE" });
    expect(uploader.calls).toHaveLength(0);
  });
});
