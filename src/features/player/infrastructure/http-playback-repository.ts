import type { AxiosInstance } from "axios";

import type { components } from "@/shared/infrastructure/api/schema";

import type { PlaybackRepository } from "../application/ports";
import type { Playback } from "../domain/playback";

type PlaybackResponse = components["schemas"]["PlaybackResponse"];

// Mismo cliente que el resto: por el proxy /api/v1 viajan la cookie del alumno (`nxf_session`) o
// la del admin (`nxf_admin`); sin ninguna, la API decide si es la muestra gratis.
export class HttpPlaybackRepository implements PlaybackRepository {
  constructor(private readonly http: AxiosInstance) {}

  async get(videoId: string): Promise<Playback> {
    const { data } = await this.http.get<PlaybackResponse>(
      `/api/v1/videos/${encodeURIComponent(videoId)}/playback`,
    );
    return {
      videoId: data.video_id,
      title: data.title,
      sources: data.sources.map((source) => ({ type: source.type, url: source.url })),
      posterUrl: data.poster_url,
      expiresAt: data.expires_at,
      watermark: data.watermark,
    };
  }
}
