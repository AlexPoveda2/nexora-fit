import type { AxiosInstance } from "axios";

import type { components, operations } from "@/shared/infrastructure/api/schema";

import type { DayChanges, PlansEditorRepository } from "../application/ports";
import type { DayContent } from "../domain/day-draft";
import type { LevelChanges, PlanChanges } from "../domain/plan-public";
import type { ParsedDay, RoutinePreview } from "../domain/routine-import";
import {
  VIDEO_SEARCH_LIMIT,
  type SportOption,
  type VideoResults,
  type VideoSearch,
} from "../domain/video-search";
import type {
  Block,
  BlockType,
  Day,
  Exercise,
  Level,
  LevelName,
  PlanSummary,
  PlanTree,
  Week,
} from "../domain/plan-tree";

type Schemas = components["schemas"];
type PlanSummaryResponse = Schemas["PlanSummaryResponse"];
type PlanTreeResponse = Schemas["PlanTreeResponse"];
type LevelResponse = Schemas["LevelResponse"];
type WeekResponse = Schemas["WeekResponse"];
type DayResponse = Schemas["DayResponse"];
type BlockResponse = Schemas["BlockResponse"];
type ExerciseResponse = Schemas["ExerciseResponse"];
type UpdateDayRequest = Schemas["UpdateDayRequest"];
type DayContentRequest = Schemas["DayContentRequest"];
type UpdatePlanRequest = Schemas["UpdatePlanRequest"];
type UpdateLevelRequest = Schemas["UpdateLevelRequest"];
type ExtraVideosRequest = Schemas["ExtraVideosRequest"];
type VideoPageResponse = Schemas["VideoPageResponse"];
type SportResponse = Schemas["SportResponse"];
type ParseRoutineRequest = Schemas["ParseRoutineRequest"];
type RoutinePreviewResponse = Schemas["RoutinePreviewResponse"];
type ParsedDayResponse = Schemas["ParsedDayResponse"];
type ListVideosQuery = NonNullable<
  operations["list_videos_api_v1_admin_videos_get"]["parameters"]["query"]
>;

const BLOCK_TYPES: readonly string[] = ["warmup", "main", "cooldown", "other"];
const LEVEL_NAMES: readonly string[] = ["basic", "intermediate", "custom"];

// El árbol trae `type` y `name` como texto libre en el OpenAPI; la API solo guarda estos valores.
const toBlockType = (type: string): BlockType =>
  BLOCK_TYPES.includes(type) ? (type as BlockType) : "other";
const toLevelName = (name: string): LevelName =>
  LEVEL_NAMES.includes(name) ? (name as LevelName) : "custom";

function toExercise(data: ExerciseResponse): Exercise {
  return {
    name: data.name,
    sets: data.sets,
    repsOrTime: data.reps_or_time,
    rest: data.rest,
    notes: data.notes,
    videoIds: data.video_ids,
  };
}

function toBlock(data: BlockResponse): Block {
  return {
    type: toBlockType(data.type),
    title: data.title,
    exercises: data.exercises.map(toExercise),
  };
}

function toDay(data: DayResponse): Day {
  return {
    id: data.id,
    number: data.number,
    title: data.title,
    durationMin: data.duration_min,
    blocks: data.blocks.map(toBlock),
  };
}

const byNumber = (a: { number: number }, b: { number: number }) => a.number - b.number;

// La UI se apoya en el orden (↑↓, «el nuevo va al final»): se ordena por número aunque la API ya
// los mande así.
const toWeek = (data: WeekResponse): Week => ({
  id: data.id,
  number: data.number,
  days: [...data.days].sort(byNumber).map(toDay),
});

function toLevel(data: LevelResponse): Level {
  return {
    id: data.id,
    name: toLevelName(data.name),
    order: data.order,
    weeksCount: data.weeks_count,
    daysPerWeek: data.days_per_week,
    minutesPerSession: data.minutes_per_session,
    outcome: data.outcome,
    weeks: [...data.weeks].sort(byNumber).map(toWeek),
  };
}

const toParsedDay = (data: ParsedDayResponse): ParsedDay => ({
  week: data.week,
  number: data.number,
  title: data.title,
  durationMin: data.duration_min,
  blocks: data.blocks.map(toBlock),
});

const toSummary = (data: PlanSummaryResponse): PlanSummary => ({
  id: data.id,
  slug: data.slug,
  sport: data.sport,
  name: data.name,
  isCustom: data.is_custom,
  published: data.published,
});

export function toPlanTree(data: PlanTreeResponse): PlanTree {
  return {
    ...toSummary(data),
    description: data.description,
    tagline: data.tagline,
    audience: data.audience,
    equipment: data.equipment,
    imageKey: data.image_key,
    imageUrl: data.image_url,
    sampleVideoId: data.sample_video_id,
    sampleDayId: data.sample_day_id,
    extraVideoIds: data.extra_video_ids,
    levels: [...data.levels].sort((a, b) => a.order - b.order).map(toLevel),
    videos: data.videos.map(({ id, title, status, sport, category }) => ({
      id,
      title,
      status,
      sport,
      category,
    })),
  };
}

const path = (resource: string, id: string) =>
  `/api/v1/admin/${resource}/${encodeURIComponent(id)}`;

/** `copy_from` solo si viene: sin body, la API crea la semana o el día vacío. */
const copyBody = (copyFrom?: string) => (copyFrom ? { copy_from: copyFrom } : undefined);

// Editor de planes del panel (endpoints §10.3). Con la cookie nxf_admin, vía el proxy /api/v1.
export class HttpPlansEditorRepository implements PlansEditorRepository {
  constructor(private readonly http: AxiosInstance) {}

  async list(): Promise<PlanSummary[]> {
    const { data } = await this.http.get<PlanSummaryResponse[]>("/api/v1/admin/plans");
    return data.map(toSummary);
  }

  async get(planId: string): Promise<PlanTree> {
    const { data } = await this.http.get<PlanTreeResponse>(path("plans", planId));
    return toPlanTree(data);
  }

  async addWeek(levelId: string, copyFrom?: string): Promise<PlanTree> {
    const { data } = await this.http.post<PlanTreeResponse>(
      `${path("levels", levelId)}/weeks`,
      copyBody(copyFrom),
    );
    return toPlanTree(data);
  }

  async removeWeek(weekId: string): Promise<PlanTree> {
    const { data } = await this.http.delete<PlanTreeResponse>(path("weeks", weekId));
    return toPlanTree(data);
  }

  async addDay(weekId: string, copyFrom?: string): Promise<PlanTree> {
    const { data } = await this.http.post<PlanTreeResponse>(
      `${path("weeks", weekId)}/days`,
      copyBody(copyFrom),
    );
    return toPlanTree(data);
  }

  async updateDay(dayId: string, changes: DayChanges): Promise<PlanTree> {
    // Solo las claves presentes: la API trata un campo ausente como "no cambia" y `null` es 422.
    const body: UpdateDayRequest = {};
    if (changes.title !== undefined) body.title = changes.title;
    if (changes.durationMin !== undefined) body.duration_min = changes.durationMin;
    if (changes.number !== undefined) body.number = changes.number;
    const { data } = await this.http.patch<PlanTreeResponse>(path("days", dayId), body);
    return toPlanTree(data);
  }

  async removeDay(dayId: string): Promise<PlanTree> {
    const { data } = await this.http.delete<PlanTreeResponse>(path("days", dayId));
    return toPlanTree(data);
  }

  async saveDayContent(dayId: string, content: DayContent): Promise<PlanTree> {
    const body: DayContentRequest = {
      title: content.title,
      duration_min: content.durationMin,
      blocks: content.blocks.map((block) => ({
        type: block.type,
        title: block.title,
        exercises: block.exercises.map((exercise) => ({
          name: exercise.name,
          sets: exercise.sets,
          reps_or_time: exercise.repsOrTime,
          rest: exercise.rest,
          notes: exercise.notes,
          video_ids: exercise.videoIds,
        })),
      })),
    };
    const { data } = await this.http.put<PlanTreeResponse>(`${path("days", dayId)}/content`, body);
    return toPlanTree(data);
  }

  async searchVideos({ q, sport }: VideoSearch): Promise<VideoResults> {
    const params: ListVideosQuery = { page: 1, page_size: VIDEO_SEARCH_LIMIT };
    if (q) params.q = q;
    if (sport) params.sport = sport;
    const { data } = await this.http.get<VideoPageResponse>("/api/v1/admin/videos", { params });
    return {
      items: data.items.map(({ id, title, status, sport, category }) => ({
        id,
        title,
        status,
        sport,
        category,
      })),
      total: data.total,
    };
  }

  async sports(): Promise<SportOption[]> {
    const { data } = await this.http.get<SportResponse[]>("/api/v1/admin/sports");
    return data.map(({ code, name }) => ({ code, name }));
  }

  async updatePlan(planId: string, changes: PlanChanges): Promise<PlanTree> {
    // Solo lo que viene: el PATCH es parcial y `null` en los demás campos es 422.
    const body: UpdatePlanRequest = {};
    if (changes.name !== undefined) body.name = changes.name;
    if (changes.tagline !== undefined) body.tagline = changes.tagline;
    if (changes.description !== undefined) body.description = changes.description;
    if (changes.audience !== undefined) body.audience = changes.audience;
    if (changes.equipment !== undefined) body.equipment = changes.equipment;
    if (changes.published !== undefined) body.published = changes.published;
    if (changes.imageKey !== undefined) body.image_key = changes.imageKey;
    if (changes.sampleVideoId !== undefined) body.sample_video_id = changes.sampleVideoId;
    if (changes.sampleDayId !== undefined) body.sample_day_id = changes.sampleDayId;
    const { data } = await this.http.patch<PlanTreeResponse>(path("plans", planId), body);
    return toPlanTree(data);
  }

  async updateLevel(levelId: string, changes: LevelChanges): Promise<PlanTree> {
    const body: UpdateLevelRequest = {};
    if (changes.weeksCount !== undefined) body.weeks_count = changes.weeksCount;
    if (changes.daysPerWeek !== undefined) body.days_per_week = changes.daysPerWeek;
    if (changes.minutesPerSession !== undefined) {
      body.minutes_per_session = changes.minutesPerSession;
    }
    if (changes.outcome !== undefined) body.outcome = changes.outcome;
    const { data } = await this.http.patch<PlanTreeResponse>(path("levels", levelId), body);
    return toPlanTree(data);
  }

  async setExtraVideos(planId: string, videoIds: string[]): Promise<PlanTree> {
    const body: ExtraVideosRequest = { video_ids: videoIds };
    const { data } = await this.http.put<PlanTreeResponse>(
      `${path("plans", planId)}/extra-videos`,
      body,
    );
    return toPlanTree(data);
  }

  async parseRoutine(text: string): Promise<RoutinePreview> {
    const body: ParseRoutineRequest = { text };
    const { data } = await this.http.post<RoutinePreviewResponse>(
      "/api/v1/admin/routines/parse",
      body,
    );
    return {
      planName: data.plan_name,
      level: data.level === null ? null : toLevelName(data.level),
      days: data.days.map(toParsedDay),
      unrecognized: data.unrecognized.map(({ line, text: lineText }) => ({ line, text: lineText })),
      videoIds: data.video_ids,
      unknownVideoIds: data.unknown_video_ids,
    };
  }
}
