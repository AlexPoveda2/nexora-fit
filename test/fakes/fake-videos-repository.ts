import type { VideosRepository } from "@/features/admin/videos/application/ports";
import type { CategoryChanges, NewCategory } from "@/features/admin/videos/domain/category";
import type { UploadTicket } from "@/features/admin/videos/domain/upload";
import type {
  Category,
  Sport,
  VideoChanges,
  VideoDetail,
  VideoDraft,
  VideoPage,
  VideoSummary,
} from "@/features/admin/videos/domain/video";
import { AppError } from "@/shared/domain/errors";

import { sampleTicket } from "./fake-video-uploader";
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

export function sampleDetail(overrides: Partial<VideoDetail> = {}): VideoDetail {
  return {
    ...sampleVideo(),
    description: "Golpe recto con la mano adelantada.",
    version: 1,
    sizeMb: 48.5,
    usedIn: [
      {
        id: "03a46d0f-99ff-4260-ba29-ad7a3f68af44",
        slug: "boxeo",
        name: "Boxeo",
        isCustom: false,
      },
    ],
    ...overrides,
  };
}

type FakeVideosOptions = {
  /** La biblioteca completa; `list` la filtra y pagina en memoria como la API. */
  videos?: VideoSummary[];
  sports?: Sport[] | Error;
  /** Errores sucesivos de `list`; `undefined` en la lista = ese intento sale bien. */
  listErrors?: (Error | undefined)[];
  /** Detalles que conoce `get`; un `Error` hace que falle. Sin entrada: `NOT_FOUND`. */
  details?: Record<string, VideoDetail | Error>;
  /** Lo que responde `nextId` por `"BOX-GOL"`; sin entrada, `<prefijo>-001`. */
  nextIds?: Record<string, string | Error>;
  registerErrors?: (Error | undefined)[];
  updateErrors?: (Error | undefined)[];
  removeErrors?: (Error | undefined)[];
  createCategoryErrors?: (Error | undefined)[];
  updateCategoryErrors?: (Error | undefined)[];
  startUploadErrors?: (Error | undefined)[];
  completeUploadErrors?: (Error | undefined)[];
  /** Firma que entrega `startUpload` (por defecto `sampleTicket()` de fake-video-uploader). */
  ticket?: UploadTicket;
};

type ErrorLists = Required<
  Pick<
    FakeVideosOptions,
    | "registerErrors"
    | "updateErrors"
    | "removeErrors"
    | "createCategoryErrors"
    | "updateCategoryErrors"
    | "startUploadErrors"
    | "completeUploadErrors"
  >
>;

/** Biblioteca de videos en memoria: guarda con qué se llamó cada método. */
export class FakeVideosRepository implements VideosRepository {
  readonly listCalls: { filters: VideoFilters; pageSize: number }[] = [];
  readonly nextIdCalls: { sport: string; category: string }[] = [];
  readonly registered: VideoDraft[] = [];
  readonly updates: { id: string; changes: VideoChanges }[] = [];
  readonly removed: string[] = [];
  readonly createdCategories: { sport: string; category: NewCategory }[] = [];
  readonly categoryUpdates: { id: string; changes: CategoryChanges }[] = [];
  readonly startedUploads: string[] = [];
  readonly completedUploads: { id: string; uploadId: string }[] = [];

  private readonly videos: VideoSummary[];
  private readonly sportsResult: Sport[] | Error;
  private readonly listErrors: (Error | undefined)[];
  private readonly details: Record<string, VideoDetail | Error>;
  private readonly nextIds: Record<string, string | Error>;
  private readonly errors: ErrorLists;
  private readonly ticket: UploadTicket;

  constructor({
    videos = sampleVideos,
    sports = sampleSports,
    listErrors = [],
    details = { [sampleDetail().id]: sampleDetail() },
    nextIds = {},
    registerErrors = [],
    updateErrors = [],
    removeErrors = [],
    createCategoryErrors = [],
    updateCategoryErrors = [],
    startUploadErrors = [],
    completeUploadErrors = [],
    // Firma vigente 4 h desde ahora, como la de la API.
    ticket = sampleTicket({ expiresAt: new Date(Date.now() + 4 * 60 * 60_000) }),
  }: FakeVideosOptions = {}) {
    this.ticket = ticket;
    this.videos = videos;
    this.sportsResult = sports;
    this.listErrors = listErrors;
    this.details = { ...details };
    this.nextIds = nextIds;
    this.errors = {
      registerErrors,
      updateErrors,
      removeErrors,
      createCategoryErrors,
      updateCategoryErrors,
      startUploadErrors,
      completeUploadErrors,
    };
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

  async nextId(sport: string, category: string): Promise<string> {
    this.nextIdCalls.push({ sport, category });
    const next = this.nextIds[`${sport}-${category}`] ?? `${sport}-${category}-001`;
    if (next instanceof Error) throw next;
    return next;
  }

  async register(draft: VideoDraft): Promise<VideoDetail> {
    const error = this.errors.registerErrors[this.registered.length];
    this.registered.push(draft);
    if (error) throw error;
    const detail: VideoDetail = {
      ...draft,
      status: "draft",
      uploadStatus: null,
      durationS: null,
      version: 1,
      sizeMb: null,
      usedIn: [],
    };
    this.details[draft.id] = detail;
    return detail;
  }

  async get(id: string): Promise<VideoDetail> {
    const detail = this.details[id];
    if (detail === undefined) throw new AppError("NOT_FOUND", 404);
    if (detail instanceof Error) throw detail;
    return detail;
  }

  async update(id: string, changes: VideoChanges): Promise<VideoDetail> {
    const error = this.errors.updateErrors[this.updates.length];
    this.updates.push({ id, changes });
    if (error) throw error;
    const updated = { ...(await this.get(id)), ...changes };
    this.details[id] = updated;
    return updated;
  }

  async startUpload(id: string): Promise<UploadTicket> {
    const error = this.errors.startUploadErrors[this.startedUploads.length];
    this.startedUploads.push(id);
    if (error) throw error;
    await this.get(id);
    return this.ticket;
  }

  async completeUpload(id: string, uploadId: string): Promise<VideoDetail> {
    const error = this.errors.completeUploadErrors[this.completedUploads.length];
    this.completedUploads.push({ id, uploadId });
    if (error) throw error;
    const current = await this.get(id);
    // Como la API: sin versión vigente pasa a `processing`; un reemplazo sigue `ready`.
    const updated: VideoDetail =
      current.status === "ready"
        ? { ...current, uploadStatus: "processing" }
        : { ...current, status: "processing", uploadStatus: "processing" };
    this.details[id] = updated;
    return updated;
  }

  async remove(id: string): Promise<void> {
    const error = this.errors.removeErrors[this.removed.length];
    this.removed.push(id);
    if (error) throw error;
    delete this.details[id];
  }

  async createCategory(sport: string, category: NewCategory): Promise<Category> {
    const error = this.errors.createCategoryErrors[this.createdCategories.length];
    this.createdCategories.push({ sport, category });
    if (error) throw error;
    return {
      id: `cat-${this.createdCategories.length}`,
      code: category.code,
      name: category.name,
      position: category.position ?? 0,
    };
  }

  async updateCategory(id: string, changes: CategoryChanges): Promise<Category> {
    const error = this.errors.updateCategoryErrors[this.categoryUpdates.length];
    this.categoryUpdates.push({ id, changes });
    if (error) throw error;
    const sports = this.sportsResult instanceof Error ? [] : this.sportsResult;
    const current = sports.flatMap((sport) => sport.categories).find((c) => c.id === id);
    if (!current) throw new AppError("NOT_FOUND", 404);
    return { ...current, ...changes };
  }
}
