import type { AxiosInstance } from "axios";

import { HttpPlaybackRepository } from "./http-playback-repository";

// Prueba de contrato (guía front §11.2): la forma de `GET /videos/{id}/playback` del back
// (PR #183), con una firma de ejemplo. En local Bunny no está configurado y la API responde 503.
const response = {
  video_id: "BOX-GOL-001",
  title: "Golpe recto",
  sources: [
    {
      type: "application/x-mpegURL",
      url: "https://vz-abc.b-cdn.net/guid-box-gol-001/playlist.m3u8?token=t0k3n&expires=1765210000",
    },
  ],
  poster_url:
    "https://vz-abc.b-cdn.net/guid-box-gol-001/thumbnail.jpg?token=p0st&expires=1765210000",
  expires_at: "2026-12-08T19:26:40Z",
  watermark: "laura@correo.com",
};

it("pide GET /videos/{id}/playback y mapea a camelCase", async () => {
  const get = jest.fn().mockResolvedValue({ data: response });
  const repo = new HttpPlaybackRepository({ get } as unknown as AxiosInstance);

  const playback = await repo.get("BOX-GOL-001");

  expect(get).toHaveBeenCalledWith("/api/v1/videos/BOX-GOL-001/playback");
  expect(playback).toEqual({
    videoId: "BOX-GOL-001",
    title: "Golpe recto",
    sources: [{ type: "application/x-mpegURL", url: response.sources[0]!.url }],
    posterUrl: response.poster_url,
    expiresAt: "2026-12-08T19:26:40Z",
    watermark: "laura@correo.com",
  });
});

it("la muestra gratis llega sin marca de agua ni poster", async () => {
  const get = jest
    .fn()
    .mockResolvedValue({ data: { ...response, watermark: null, poster_url: null } });
  const repo = new HttpPlaybackRepository({ get } as unknown as AxiosInstance);

  const playback = await repo.get("BOX-GOL-001");

  expect(playback.watermark).toBeNull();
  expect(playback.posterUrl).toBeNull();
});

it("escapa el ID en la ruta", async () => {
  const get = jest.fn().mockResolvedValue({ data: response });
  const repo = new HttpPlaybackRepository({ get } as unknown as AxiosInstance);

  await repo.get("BOX/../x");

  expect(get).toHaveBeenCalledWith("/api/v1/videos/BOX%2F..%2Fx/playback");
});
