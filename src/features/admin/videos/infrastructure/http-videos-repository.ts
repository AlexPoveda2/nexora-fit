import type { AxiosInstance } from "axios";

import type { components, operations } from "@/shared/infrastructure/api/schema";

import type { VideosRepository } from "../application/ports";
import type { Sport, VideoLevel, VideoPage, VideoSummary } from "../domain/video";
import type { VideoFilters } from "../domain/video-filters";

type Schemas = components["schemas"];
type VideoPageResponse = Schemas["VideoPageResponse"];
type VideoSummaryResponse = Schemas["VideoSummaryResponse"];
type SportResponse = Schemas["SportResponse"];
type ListVideosQuery = NonNullable<
  operations["list_videos_api_v1_admin_videos_get"]["parameters"]["query"]
>;

// La API solo acepta estos dos (o null); cualquier otro valor sería un dato corrupto.
function toLevel(level: string | null): VideoLevel | null {
  return level === "basic" || level === "intermediate" ? level : null;
}

export function toVideoSummary(data: VideoSummaryResponse): VideoSummary {
  return {
    id: data.id,
    title: data.title,
    sport: data.sport,
    category: data.category,
    suggestedLevel: toLevel(data.suggested_level),
    status: data.status,
    uploadStatus: data.upload_status,
    durationS: data.duration_s,
  };
}

// Biblioteca de videos del panel (endpoints §10.4). Con la cookie nxf_admin, vía el proxy /api/v1.
export class HttpVideosRepository implements VideosRepository {
  constructor(private readonly http: AxiosInstance) {}

  async list(filters: VideoFilters, pageSize: number): Promise<VideoPage> {
    const params: ListVideosQuery = { page: filters.page, page_size: pageSize };
    if (filters.q) params.q = filters.q;
    if (filters.sport) params.sport = filters.sport;
    if (filters.sport && filters.category) params.category = filters.category;
    if (filters.status) params.status = filters.status;
    const { data } = await this.http.get<VideoPageResponse>("/api/v1/admin/videos", { params });
    return {
      items: data.items.map(toVideoSummary),
      total: data.total,
      page: data.page,
      pageSize: data.page_size,
    };
  }

  async sports(): Promise<Sport[]> {
    const { data } = await this.http.get<SportResponse[]>("/api/v1/admin/sports");
    return data.map((sport) => ({
      code: sport.code,
      name: sport.name,
      categories: sport.categories.map(({ id, code, name, position }) => ({
        id,
        code,
        name,
        position,
      })),
    }));
  }
}
