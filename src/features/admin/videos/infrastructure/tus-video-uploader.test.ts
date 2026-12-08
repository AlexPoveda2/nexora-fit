import type { UploadOptions } from "tus-js-client";

import { sampleTicket } from "@/test/fakes/fake-video-uploader";

import { TusVideoUploader } from "./tus-video-uploader";

const file = new File([new Uint8Array(2048)], "gancho.mp4", {
  type: "video/mp4",
  lastModified: 1_765_000_000_000,
});

/** Un `Upload` de tus-js-client de mentira: guarda las opciones y deja disparar sus eventos. */
function fakeTus(previous: { uploadUrl: string }[] = []) {
  const state = {
    options: null as UploadOptions | null,
    started: 0,
    resumedFrom: null as unknown,
    aborted: null as boolean | null,
  };
  const factory = async (_file: File, options: UploadOptions) => {
    state.options = options;
    return {
      start: () => {
        state.started += 1;
      },
      abort: async (shouldTerminate?: boolean) => {
        state.aborted = shouldTerminate ?? false;
      },
      findPreviousUploads: async () => previous as never,
      resumeFromPreviousUpload: (upload: unknown) => {
        state.resumedFrom = upload;
      },
    };
  };
  return { state, uploader: new TusVideoUploader(factory) };
}

describe("TusVideoUploader", () => {
  it("sube por TUS con el endpoint, los headers y los metadatos de la API", async () => {
    const { state, uploader } = fakeTus();
    const progress: number[] = [];

    const done = uploader.upload(file, sampleTicket(), ({ bytesSent }) => progress.push(bytesSent));
    await waitForStart(state);
    state.options!.onProgress!(1024, 2048);
    state.options!.onSuccess!({ lastResponse: {} as never });
    await done;

    expect(state.options).toMatchObject({
      endpoint: "https://video.bunnycdn.com/tusupload",
      headers: sampleTicket().headers,
      metadata: { title: "BOX-GOL-001 · Golpe recto", filetype: "video/mp4" },
      removeFingerprintOnSuccess: true,
    });
    expect(progress).toEqual([1024]);
  });

  it("la huella incluye la subida: solo se reanuda la misma", async () => {
    const { state, uploader } = fakeTus();

    void uploader.upload(file, sampleTicket(), () => {});
    await waitForStart(state);

    await expect(state.options!.fingerprint!(file, state.options!)).resolves.toBe(
      `nxf-video-${sampleTicket().uploadId}-2048-1765000000000`,
    );
  });

  it("si la subida ya había empezado, sigue desde ahí", async () => {
    const previous = [{ uploadUrl: "https://video.bunnycdn.com/tusupload/abc" }];
    const { state, uploader } = fakeTus(previous);

    void uploader.upload(file, sampleTicket(), () => {});
    await waitForStart(state);

    expect(state.resumedFrom).toBe(previous[0]);
  });

  it("un error del proveedor llega como UPLOAD_FAILED con su status", async () => {
    const { state, uploader } = fakeTus();

    const done = uploader.upload(file, sampleTicket(), () => {});
    await waitForStart(state);
    state.options!.onError!(
      Object.assign(new Error("tus: unexpected response"), {
        originalResponse: { getStatus: () => 401 },
      }),
    );

    await expect(done).rejects.toMatchObject({ code: "UPLOAD_FAILED", status: 401 });
  });

  it("cancelar con la señal detiene la subida sin borrarla del proveedor", async () => {
    const { state, uploader } = fakeTus();
    const controller = new AbortController();

    const done = uploader.upload(file, sampleTicket(), () => {}, controller.signal);
    await waitForStart(state);
    controller.abort();

    await expect(done).rejects.toMatchObject({ code: "UPLOAD_ABORTED" });
    expect(state.aborted).toBe(false);
  });

  it("rechaza un método que no es TUS", async () => {
    const { uploader } = fakeTus();

    await expect(
      uploader.upload(file, sampleTicket({ method: "put" }), () => {}),
    ).rejects.toMatchObject({ code: "UPLOAD_UNSUPPORTED" });
  });

  it("reintenta cortes de red y errores del servidor, no los rechazos", async () => {
    const { state, uploader } = fakeTus();
    void uploader.upload(file, sampleTicket(), () => {});
    await waitForStart(state);
    const retry = (status: number | null) =>
      state.options!.onShouldRetry!(
        { originalResponse: status === null ? null : { getStatus: () => status } } as never,
        0,
        state.options!,
      );

    expect(retry(null)).toBe(true);
    expect(retry(502)).toBe(true);
    expect(retry(409)).toBe(true);
    expect(retry(401)).toBe(false);
    expect(retry(404)).toBe(false);
  });
});

async function waitForStart(state: { started: number }) {
  for (let i = 0; i < 10 && state.started === 0; i++) await Promise.resolve();
  expect(state.started).toBe(1);
}
