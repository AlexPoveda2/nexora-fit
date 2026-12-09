import type { ErrorData } from "hls.js";

import { AppError } from "@/shared/domain/errors";

import { HlsMediaEngine, type HlsClass } from "./hls-media-engine";

const HLS_URL = "https://vz-abc.b-cdn.net/guid/playlist.m3u8?token=t0k3n&expires=1765210000";
const hlsSource = { type: "application/x-mpegURL", url: HLS_URL };

/** Una clase `Hls` de mentira: guarda lo que se le pidió y deja disparar sus errores. */
function fakeHls({ supported = true, failOnLoad = false } = {}) {
  const state = {
    config: null as unknown,
    loaded: null as string | null,
    attachedTo: null as HTMLMediaElement | null,
    destroyed: 0,
    recovered: 0,
    emitError: (() => {}) as (data: Partial<ErrorData>) => void,
  };
  class FakeHls {
    static isSupported = () => supported;
    static Events = { ERROR: "hlsError" };
    static ErrorTypes = { MEDIA_ERROR: "mediaError", NETWORK_ERROR: "networkError" };
    constructor(config: unknown) {
      state.config = config;
    }
    loadSource(url: string) {
      if (failOnLoad) throw new Error("boom");
      state.loaded = url;
    }
    attachMedia(media: HTMLMediaElement) {
      state.attachedTo = media;
    }
    destroy() {
      state.destroyed += 1;
    }
    recoverMediaError() {
      state.recovered += 1;
    }
    on(_event: string, listener: (event: string, data: Partial<ErrorData>) => void) {
      state.emitError = (data) => listener("hlsError", data);
    }
  }
  return { state, engine: new HlsMediaEngine(async () => FakeHls as unknown as HlsClass) };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

it("con MSE carga la lista HLS con hls.js, sin registros", async () => {
  const { state, engine } = fakeHls();
  const video = document.createElement("video");

  engine.attach(video, [hlsSource], () => {});
  await flush();

  expect(state.loaded).toBe(HLS_URL);
  expect(state.attachedTo).toBe(video);
  expect(state.config).toMatchObject({ debug: false });
});

it("un error fatal de hls.js llega como PLAYBACK_FAILED con el status y sin la URL", async () => {
  const { state, engine } = fakeHls();
  const errors: AppError[] = [];

  engine.attach(document.createElement("video"), [hlsSource], (error) => errors.push(error));
  await flush();
  state.emitError({ fatal: false });
  state.emitError({ fatal: true, response: { code: 403, url: HLS_URL } });

  expect(errors).toHaveLength(1);
  expect(errors[0]).toMatchObject({ code: "PLAYBACK_FAILED", status: 403 });
  expect(errors[0]!.message).not.toContain("token");
});

it("un error fatal del decodificador se intenta salvar una vez antes de avisar", async () => {
  const { state, engine } = fakeHls();
  const errors: AppError[] = [];

  engine.attach(document.createElement("video"), [hlsSource], (error) => errors.push(error));
  await flush();
  state.emitError({ fatal: true, type: "mediaError" as ErrorData["type"] });
  expect(state.recovered).toBe(1);
  expect(errors).toEqual([]);
  state.emitError({ fatal: true, type: "mediaError" as ErrorData["type"] });

  expect(errors.map((error) => error.code)).toEqual(["PLAYBACK_FAILED"]);
});

it("si hls.js falla al arrancar avisa PLAYBACK_FAILED, no un error de red", async () => {
  const { engine } = fakeHls({ failOnLoad: true });
  const errors: AppError[] = [];

  engine.attach(document.createElement("video"), [hlsSource], (error) => errors.push(error));
  await flush();

  expect(errors.map((error) => error.code)).toEqual(["PLAYBACK_FAILED"]);
});

it("sin MSE ni HLS nativo usa el MP4 si la API lo manda", async () => {
  const { engine } = fakeHls({ supported: false });
  const video = document.createElement("video");
  video.canPlayType = () => "";
  const errors: AppError[] = [];

  engine.attach(video, [hlsSource, { type: "video/mp4", url: "https://r2/480p.mp4" }], (error) =>
    errors.push(error),
  );
  await flush();

  expect(video.getAttribute("src")).toBe("https://r2/480p.mp4");
  expect(errors).toEqual([]);
});

it("detach destruye hls.js y suelta la fuente", async () => {
  const { state, engine } = fakeHls();
  const video = document.createElement("video");

  const attachment = engine.attach(video, [hlsSource], () => {});
  await flush();
  attachment.detach();

  expect(state.destroyed).toBe(1);
  expect(video.getAttribute("src")).toBeNull();
});

it("si se suelta antes de cargar hls.js, no llega a conectarlo", async () => {
  const { state, engine } = fakeHls();

  engine.attach(document.createElement("video"), [hlsSource], () => {}).detach();
  await flush();

  expect(state.loaded).toBeNull();
});

it("sin MSE usa el HLS nativo del navegador (Safari viejo)", async () => {
  const { state, engine } = fakeHls({ supported: false });
  const video = document.createElement("video");
  video.canPlayType = () => "maybe";

  engine.attach(video, [hlsSource], () => {});
  await flush();

  expect(state.loaded).toBeNull();
  expect(video.getAttribute("src")).toBe(HLS_URL);
});

it("sin MSE ni HLS nativo avisa PLAYBACK_UNSUPPORTED", async () => {
  const { engine } = fakeHls({ supported: false });
  const video = document.createElement("video");
  video.canPlayType = () => "";
  const errors: AppError[] = [];

  engine.attach(video, [hlsSource], (error) => errors.push(error));
  await flush();

  expect(errors.map((error) => error.code)).toEqual(["PLAYBACK_UNSUPPORTED"]);
});

it("un MP4 va directo al video y su error llega como PLAYBACK_FAILED", () => {
  const { state, engine } = fakeHls();
  const video = document.createElement("video");
  const errors: AppError[] = [];

  engine.attach(video, [{ type: "video/mp4", url: "https://r2/720p.mp4" }], (error) =>
    errors.push(error),
  );
  video.dispatchEvent(new Event("error"));

  expect(video.getAttribute("src")).toBe("https://r2/720p.mp4");
  expect(state.loaded).toBeNull();
  expect(errors.map((error) => error.code)).toEqual(["PLAYBACK_FAILED"]);
});

it("si no se puede bajar hls.js, avisa un error de red", async () => {
  const engine = new HlsMediaEngine(() => Promise.reject(new Error("chunk")));
  const errors: AppError[] = [];

  engine.attach(document.createElement("video"), [hlsSource], (error) => errors.push(error));
  await flush();

  expect(errors.map((error) => error.code)).toEqual(["NETWORK_ERROR"]);
});

it("sin fuentes avisa PLAYBACK_FAILED", () => {
  const { engine } = fakeHls();
  const errors: AppError[] = [];

  engine.attach(document.createElement("video"), [], (error) => errors.push(error));

  expect(errors.map((error) => error.code)).toEqual(["PLAYBACK_FAILED"]);
});
