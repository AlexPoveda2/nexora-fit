import type { VideosRepository } from "@/features/admin/videos/application/ports";
import type { Sport, VideoPage, VideoSummary } from "@/features/admin/videos/domain/video";
import type { VideoFilters } from "@/features/admin/videos/domain/video-filters";

export const sampleSports: Sport[] = [
  {
    code: "BOX",
    name: "Boxeo",
    categories: [
      { id: "4862c066-612d-4c08-b465-ad4d1a1cb7c8", code: "GOL", name: "Golpes", position: 1 },
      { id: "0b6c7c43-8d4f-4a5e-9a0b-3c2d1e0f9a8b", code: "GUA", name: "Guardia", position: 2 },
    ],
  },
  {
    code: "CAL",
    name: "Calistenia",
    categories: [
      { id: "dd9124d4-ae43-4100-99a0-382e3d07f5d1", code: "FUN", name: "Fundamentos", position: 1 },
    ],
  },
  { code: "GEN", name: "General", categories: [] },
];

export function sampleVideo(overrides: Partial<VideoSummary> = {}): VideoSummary {
  return {
    id: "BOX-GOL-001",
    title: "Golpe recto",
    sport: "BOX",
    category: "GOL",
    suggestedLevel: "basic",
    status: "ready",
    uploadStatus: null,
    durationS: 95,
    ...overrides,
  };
}

export const sampleVideos: VideoSummary[] = [
  sampleVideo(),
  sampleVideo({
    id: "BOX-GUA-001",
    title: "Guardia alta",
    category: "GUA",
    status: "draft",
    durationS: null,
  }),
  sampleVideo({
    id: "CAL-FUN-001",
    title: "Australiana",
    sport: "CAL",
    category: "FUN",
    status: "processing",
    suggestedLevel: null,
  }),
];

type FakeVideosOptions = {
  /** La biblioteca completa; `list` la filtra y pagina en memoria como la API. */
  videos?: VideoSummary[];
  sports?: Sport[] | Error;
  /** Errores sucesivos de `list`; `undefined` en la lista = ese intento sale bien. */
  listErrors?: (Error | undefined)[];
};

/** Biblioteca de videos en memoria: guarda con qué filtros se pidió cada página. */
export class FakeVideosRepository implements VideosRepository {
  readonly listCalls: { filters: VideoFilters; pageSize: number }[] = [];

  private readonly videos: VideoSummary[];
  private readonly sportsResult: Sport[] | Error;
  private readonly listErrors: (Error | undefined)[];

  constructor({
    videos = sampleVideos,
    sports = sampleSports,
    listErrors = [],
  }: FakeVideosOptions = {}) {
    this.videos = videos;
    this.sportsResult = sports;
    this.listErrors = listErrors;
  }

  async list(filters: VideoFilters, pageSize: number): Promise<VideoPage> {
    const error = this.listErrors[this.listCalls.length];
    this.listCalls.push({ filters, pageSize });
    if (error) throw error;
    const q = filters.q.toLowerCase();
    const matching = this.videos.filter(
      (video) =>
        (!q || video.id.toLowerCase().includes(q) || video.title.toLowerCase().includes(q)) &&
        (!filters.sport || video.sport === filters.sport) &&
        (!filters.category || video.category === filters.category) &&
        (!filters.status || video.status === filters.status),
    );
    const start = (filters.page - 1) * pageSize;
    return {
      items: matching.slice(start, start + pageSize),
      total: matching.length,
      page: filters.page,
      pageSize,
    };
  }

  async sports(): Promise<Sport[]> {
    if (this.sportsResult instanceof Error) throw this.sportsResult;
    return this.sportsResult;
  }
}
