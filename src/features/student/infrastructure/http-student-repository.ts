import type { AxiosInstance } from "axios";

import type { components } from "@/shared/infrastructure/api/schema";

import { AppError } from "@/shared/domain/errors";
import { isPurchaseLevel } from "@/shared/domain/purchase-levels";

import type { StudentRepository } from "../application/ports";
import type {
  CustomPlan,
  DirectAccessDetail,
  LockedPlan,
  Overview,
  OwnedPlan,
} from "../domain/overview";
import { isLevelName, type LevelName, type MyPlan, type PlanLevel } from "../domain/plan";
import {
  FITNESS_LEVELS,
  QUESTIONNAIRE_SPORTS,
  type FitnessLevel,
  type Questionnaire,
  type QuestionnaireAnswers,
  type QuestionnaireSport,
} from "../domain/questionnaire";
import type { TechniqueCategory } from "../domain/techniques";

type Schemas = components["schemas"];
type StudentOverviewResponse = Schemas["StudentOverviewResponse"];
type OverviewPlanSchema = Schemas["OverviewPlanSchema"];
type StudentPlanResponse = Schemas["StudentPlanResponse"];
type StudentPlanLevelResponse = Schemas["StudentPlanLevelResponse"];
type StudentExerciseSchema = Schemas["StudentExerciseSchema"];
type TechniqueCategorySchema = Schemas["TechniqueCategorySchema"];
type QuestionnaireRequest = Schemas["QuestionnaireRequest"];
type DirectAccessResponse = Schemas["DirectAccessResponse"];

type QuestionnaireResponse = Schemas["QuestionnaireResponse"];

// En OpenAPI `sports` es texto libre: la API solo guarda estos códigos.
const isSport = (value: string): value is QuestionnaireSport =>
  (QUESTIONNAIRE_SPORTS as readonly string[]).includes(value);

function toQuestionnaire(data: QuestionnaireResponse): Questionnaire {
  if (!(FITNESS_LEVELS as readonly string[]).includes(data.level)) {
    throw new Error("/me/questionnaire: nivel desconocido");
  }
  return {
    goal: data.goal,
    sports: data.sports.filter(isSport),
    level: data.level as FitnessLevel,
    daysAvailable: data.days_available,
    injuries: data.injuries,
    equipment: data.equipment,
    age: data.age,
    submittedAt: data.submitted_at,
    updatedAt: data.updated_at,
  };
}

function toTechniques(data: TechniqueCategorySchema[]): TechniqueCategory[] {
  return data.map(({ category, videos }) => ({
    code: category.code,
    name: category.name,
    videos: videos.map((video) => ({
      id: video.id,
      title: video.title,
      posterUrl: video.poster_url,
      durationS: video.duration_s,
    })),
  }));
}

/**
 * El contrato garantiza `expires_at` y `progress` en un plan comprado. Si faltan, se falla en vez de
 * inventar una fecha o un «0 de 0 días»: la pantalla muestra el error con «Reintentar».
 */
function toOwnedPlan(plan: OverviewPlanSchema): OwnedPlan {
  if (!plan.expires_at || !plan.progress) {
    throw new Error(
      `GET /me/overview: el plan comprado ${plan.slug} llegó sin vencimiento o progreso`,
    );
  }
  return {
    slug: plan.slug,
    name: plan.name,
    // Un nivel que el front no conoce se muestra sin insignia, como lo de antes de los niveles.
    level: isPurchaseLevel(plan.level) ? plan.level : null,
    expiresAt: plan.expires_at,
    renewal: plan.renewal
      ? {
          productSlug: plan.renewal.product_slug,
          months: plan.renewal.months ?? null,
          level: isPurchaseLevel(plan.renewal.level) ? plan.renewal.level : null,
        }
      : null,
    progress: {
      completedDays: plan.progress.completed_days,
      totalDays: plan.progress.total_days,
    },
    levelUp: plan.level_up
      ? { productSlug: plan.level_up.product_slug, discountPct: plan.level_up.discount_pct }
      : null,
  };
}

function toLockedPlan(plan: OverviewPlanSchema): LockedPlan {
  return {
    slug: plan.slug,
    name: plan.name,
    unlock: plan.unlock
      ? { productSlug: plan.unlock.product_slug, priceCop: plan.unlock.price_cop }
      : null,
  };
}

/**
 * Pendiente de autorización (back #259) o vigente. Uno que no esté pendiente y no traiga
 * vencimiento no debería llegar: se omite en vez de mostrar una fecha inválida.
 */
function toCustomPlan(plan: Schemas["OverviewCustomPlanSchema"]): CustomPlan[] {
  const base = { slug: plan.slug, name: plan.name, whatsappUrl: whatsappLink(plan.whatsapp_url) };
  if (plan.awaiting_authorization) {
    return [{ ...base, status: "awaiting", awaitingSince: plan.awaiting_since }];
  }
  return plan.expires_at ? [{ ...base, status: "active", expiresAt: plan.expires_at }] : [];
}

/**
 * La API manda una sola lista `plans` con `owned`; el dominio la separa en comprados y bloqueados
 * (cada tarjeta tiene datos distintos), conservando el orden por nombre de la API.
 */
function toOverview(data: StudentOverviewResponse): Overview {
  return {
    student: { name: data.student.name, publicId: data.student.public_id },
    customPlans: data.custom_plans.flatMap(toCustomPlan),
    ownedPlans: data.plans.filter((plan) => plan.owned).map(toOwnedPlan),
    lockedPlans: data.plans.filter((plan) => !plan.owned).map(toLockedPlan),
    packUpgrade: data.pack_upgrade
      ? {
          productSlug: data.pack_upgrade.product_slug,
          totalCop: data.pack_upgrade.total_cop,
          months: data.pack_upgrade.months ?? null,
          level: isPurchaseLevel(data.pack_upgrade.level) ? data.pack_upgrade.level : null,
        }
      : null,
    directAccess: data.direct_access
      ? {
          active: data.direct_access.active,
          daysLeft: data.direct_access.days_left,
          questionnaireCompleted: data.direct_access.questionnaire_completed,
        }
      : null,
  };
}

function toMyPlan(data: StudentPlanResponse): MyPlan {
  return {
    slug: data.plan.slug,
    name: data.plan.name,
    custom: data.custom,
    expiresAt: data.expires_at,
    // En OpenAPI `level` es texto libre: un nivel que el front no conoce no se ofrece.
    levels: data.levels.flatMap((level) =>
      isLevelName(level.level)
        ? [
            {
              level: level.level,
              weeks: level.weeks,
              daysPerWeek: level.days_per_week,
              minutesPerSession: level.minutes_per_session,
              outcome: level.outcome,
            },
          ]
        : [],
    ),
  };
}

function toExercise(exercise: StudentExerciseSchema) {
  return {
    name: exercise.name,
    sets: exercise.sets,
    repsOrTime: exercise.reps_or_time,
    rest: exercise.rest,
    notes: exercise.notes,
    videos: exercise.videos.map((video) => ({
      id: video.id,
      title: video.title,
      posterUrl: video.poster_url,
    })),
  };
}

function toPlanLevel(data: StudentPlanLevelResponse): PlanLevel {
  return {
    plan: { slug: data.plan.slug, name: data.plan.name },
    level: data.level,
    weeks: data.weeks.map((week) => ({
      number: week.number,
      days: week.days.map((day) => ({
        id: day.id,
        number: day.number,
        title: day.title,
        durationMin: day.duration_min,
        completedAt: day.completed_at,
        blocks: day.blocks.map((block) => ({
          type: block.type,
          title: block.title,
          exercises: block.exercises.map(toExercise),
        })),
      })),
    })),
  };
}

const planPath = (slug: string) => `/api/v1/me/plans/${encodeURIComponent(slug)}`;
// Hosts del enlace de WhatsApp (`wa.me`, al que redirige `api.whatsapp.com`).
const WHATSAPP_HOSTS = ["wa.me", "api.whatsapp.com"];

/**
 * Defensa para el `href`: solo un enlace `https:` a WhatsApp llega al botón; cualquier otra cosa
 * (`javascript:`, otro sitio) queda en `null` y no hay botón. El front no arma ni corrige el
 * enlace: lo decide la API.
 */
function whatsappLink(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && WHATSAPP_HOSTS.includes(url.hostname) ? raw : null;
  } catch {
    return null;
  }
}

const QUESTIONNAIRE_PATH = "/api/v1/me/questionnaire";
const progressPath = (dayId: string) => `/api/v1/me/progress/${encodeURIComponent(dayId)}`;

// Solo en el navegador: la cookie nxf_session viaja por el proxy /api/v1 (guía front §5.4). Las
// páginas privadas no se renderizan en el servidor con la sesión del alumno (guía front §5.1).
export class HttpStudentRepository implements StudentRepository {
  constructor(private readonly http: AxiosInstance) {}

  async overview(): Promise<Overview> {
    const { data } = await this.http.get<StudentOverviewResponse>("/api/v1/me/overview");
    return toOverview(data);
  }

  async plan(slug: string): Promise<MyPlan> {
    const { data } = await this.http.get<StudentPlanResponse>(planPath(slug));
    return toMyPlan(data);
  }

  async level(slug: string, level: LevelName): Promise<PlanLevel> {
    const { data } = await this.http.get<StudentPlanLevelResponse>(
      `${planPath(slug)}/levels/${level}`,
    );
    return toPlanLevel(data);
  }

  async techniques(slug: string): Promise<TechniqueCategory[]> {
    const { data } = await this.http.get<TechniqueCategorySchema[]>(`${planPath(slug)}/techniques`);
    return toTechniques(data);
  }

  async markDay(dayId: string): Promise<void> {
    await this.http.put(progressPath(dayId));
  }

  async unmarkDay(dayId: string): Promise<void> {
    await this.http.delete(progressPath(dayId));
  }

  async directAccess(): Promise<DirectAccessDetail> {
    const { data } = await this.http.get<DirectAccessResponse>("/api/v1/me/direct-access");
    return {
      active: data.active,
      expiresAt: data.expires_at,
      daysLeft: data.days_left,
      whatsappUrl: whatsappLink(data.whatsapp_url),
      questionnaireCompleted: data.questionnaire_completed,
    };
  }

  async getQuestionnaire(): Promise<Questionnaire | null> {
    try {
      const { data } = await this.http.get<QuestionnaireResponse>(QUESTIONNAIRE_PATH);
      return toQuestionnaire(data);
    } catch (error) {
      // 404: todavía no lo ha enviado (el formulario arranca vacío).
      if (error instanceof AppError && error.code === "NOT_FOUND") return null;
      throw error;
    }
  }

  async saveQuestionnaire(answers: QuestionnaireAnswers): Promise<Questionnaire> {
    const body: QuestionnaireRequest = {
      goal: answers.goal,
      sports: answers.sports,
      level: answers.level,
      days_available: answers.daysAvailable,
      injuries: answers.injuries,
      equipment: answers.equipment,
      age: answers.age,
    };
    const { data } = await this.http.put<QuestionnaireResponse>(QUESTIONNAIRE_PATH, body);
    return toQuestionnaire(data);
  }
}
