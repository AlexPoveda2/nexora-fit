import type { PlaybackRepository } from "@/features/player/application/ports";
import type { Playback } from "@/features/player/domain/playback";

/** Firma de ejemplo, como la de `GET /videos/{id}/playback` (la URL no apunta a nada real). */
export function samplePlayback(
  videoId = "BOX-GOL-001",
  overrides: Partial<Playback> = {},
): Playback {
  return {
    videoId,
    title: "Golpe recto",
    sources: [
      {
        type: "application/x-mpegURL",
        url: `https://cdn.example/${videoId}/playlist.m3u8?token=t0k3n&expires=1765210000`,
      },
    ],
    posterUrl: null,
    expiresAt: "2026-12-08T19:26:40Z",
    watermark: "laura@correo.com",
    ...overrides,
  };
}

/** Reproducción en memoria. `errors[n]` hace fallar la llamada n (desde 0). */
export class FakePlaybackRepository implements PlaybackRepository {
  readonly requested: string[] = [];

  constructor(
    private readonly options: {
      playback?: (videoId: string) => Playback;
      errors?: (Error | undefined)[];
    } = {},
  ) {}

  async get(videoId: string): Promise<Playback> {
    const error = this.options.errors?.[this.requested.length];
    this.requested.push(videoId);
    if (error) throw error;
    return (this.options.playback ?? samplePlayback)(videoId);
  }
}
