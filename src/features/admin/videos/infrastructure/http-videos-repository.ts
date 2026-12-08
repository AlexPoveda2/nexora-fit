import type { AxiosInstance } from "axios";

import type { components, operations } from "@/shared/infrastructure/api/schema";

import type { VideosRepository } from "../application/ports";
import type { CategoryChanges, NewCategory } from "../domain/category";
import type { UploadTicket } from "../domain/upload";
import type {
  Category,
  Sport,
  VideoChanges,
  VideoDetail,
  VideoDraft,
  VideoLevel,
  VideoPage,
  VideoSummary,
} from "../domain/video";
import type { VideoFilters } from "../domain/video-filters";

type Schemas = components["schemas"];
type VideoPageResponse = Schemas["VideoPageResponse"];
type VideoSummaryResponse = Schemas["VideoSummaryResponse"];
type SportResponse = Schemas["SportResponse"];
type CategoryResponse = Schemas["CategoryResponse"];
type VideoDetailResponse = Schemas["VideoDetailResponse"];
type NextVideoIdResponse = Schemas["NextVideoIdResponse"];
type RegisterVideoRequest = Schemas["RegisterVideoRequest"];
type UpdateVideoRequest = Schemas["UpdateVideoRequest"];
type CreateCategoryRequest = Schemas["CreateCategoryRequest"];
type UpdateCategoryRequest = Schemas["UpdateCategoryRequest"];
type UploadTicketResponse = Schemas["UploadTicketResponse"];
type CompleteUploadRequest = Schemas["CompleteUploadRequest"];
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

function toVideoDetail(data: VideoDetailResponse): VideoDetail {
  return {
    ...toVideoSummary(data),
    description: data.description,
    version: data.version,
    sizeMb: data.size_mb,
    usedIn: data.used_in.map((plan) => ({
      id: plan.id,
      slug: plan.slug,
      name: plan.name,
      isCustom: plan.is_custom,
    })),
  };
}

function toCategory({ id, code, name, position }: CategoryResponse): Category {
  return { id, code, name, position };
}

const videoPath = (id: string) => `/api/v1/admin/videos/${encodeURIComponent(id)}`;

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
      categories: sport.categories.map(toCategory),
    }));
  }

  async nextId(sport: string, category: string): Promise<string> {
    const { data } = await this.http.get<NextVideoIdResponse>("/api/v1/admin/videos/next-id", {
      params: { sport, category },
    });
    return data.id;
  }

  async register(draft: VideoDraft): Promise<VideoDetail> {
    const body: RegisterVideoRequest = {
      id: draft.id,
      title: draft.title,
      description: draft.description,
      sport: draft.sport,
      category: draft.category,
      suggested_level: draft.suggestedLevel,
    };
    const { data } = await this.http.post<VideoDetailResponse>("/api/v1/admin/videos", body);
    return toVideoDetail(data);
  }

  async get(id: string): Promise<VideoDetail> {
    const { data } = await this.http.get<VideoDetailResponse>(videoPath(id));
    return toVideoDetail(data);
  }

  async update(id: string, changes: VideoChanges): Promise<VideoDetail> {
    // Solo las claves presentes: la API trata un campo ausente como "no cambia".
    const body: UpdateVideoRequest = {};
    if (changes.title !== undefined) body.title = changes.title;
    if (changes.description !== undefined) body.description = changes.description;
    if (changes.category !== undefined) body.category = changes.category;
    if (changes.suggestedLevel !== undefined) body.suggested_level = changes.suggestedLevel;
    const { data } = await this.http.patch<VideoDetailResponse>(videoPath(id), body);
    return toVideoDetail(data);
  }

  async startUpload(id: string): Promise<UploadTicket> {
    const { data } = await this.http.post<UploadTicketResponse>(`${videoPath(id)}/upload`);
    return {
      uploadId: data.upload_id,
      provider: data.provider,
      method: data.method,
      endpoint: data.endpoint,
      headers: data.headers,
      metadata: data.metadata,
      expiresAt: new Date(data.expires_at),
    };
  }

  async completeUpload(id: string, uploadId: string): Promise<VideoDetail> {
    const body: CompleteUploadRequest = { upload_id: uploadId };
    const { data } = await this.http.post<VideoDetailResponse>(
      `${videoPath(id)}/upload/complete`,
      body,
    );
    return toVideoDetail(data);
  }

  async remove(id: string): Promise<void> {
    await this.http.delete(videoPath(id));
  }

  async createCategory(sport: string, category: NewCategory): Promise<Category> {
    const body: CreateCategoryRequest = { code: category.code, name: category.name };
    if (category.position !== null) body.position = category.position;
    const { data } = await this.http.post<CategoryResponse>(
      `/api/v1/admin/sports/${encodeURIComponent(sport)}/categories`,
      body,
    );
    return toCategory(data);
  }

  async updateCategory(id: string, changes: CategoryChanges): Promise<Category> {
    const body: UpdateCategoryRequest = {};
    if (changes.name !== undefined) body.name = changes.name;
    if (changes.position !== undefined) body.position = changes.position;
    const { data } = await this.http.patch<CategoryResponse>(
      `/api/v1/admin/categories/${encodeURIComponent(id)}`,
      body,
    );
    return toCategory(data);
  }
}
