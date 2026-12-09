import type { AxiosInstance } from "axios";

import type { components } from "@/shared/infrastructure/api/schema";

import type { StudentRepository } from "../application/ports";
import type { LockedPlan, Overview, OwnedPlan } from "../domain/overview";

type Schemas = components["schemas"];
type StudentOverviewResponse = Schemas["StudentOverviewResponse"];
type OverviewPlanSchema = Schemas["OverviewPlanSchema"];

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
    expiresAt: plan.expires_at,
    renewal: plan.renewal ? { productSlug: plan.renewal.product_slug } : null,
    progress: {
      completedDays: plan.progress.completed_days,
      totalDays: plan.progress.total_days,
    },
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
 * La API manda una sola lista `plans` con `owned`; el dominio la separa en comprados y bloqueados
 * (cada tarjeta tiene datos distintos), conservando el orden por nombre de la API.
 */
function toOverview(data: StudentOverviewResponse): Overview {
  return {
    student: { name: data.student.name, publicId: data.student.public_id },
    customPlans: data.custom_plans.map((plan) => ({
      slug: plan.slug,
      name: plan.name,
      expiresAt: plan.expires_at,
    })),
    ownedPlans: data.plans.filter((plan) => plan.owned).map(toOwnedPlan),
    lockedPlans: data.plans.filter((plan) => !plan.owned).map(toLockedPlan),
    packUpgrade: data.pack_upgrade
      ? { productSlug: data.pack_upgrade.product_slug, totalCop: data.pack_upgrade.total_cop }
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

// Solo en el navegador: la cookie nxf_session viaja por el proxy /api/v1 (guía front §5.4). Las
// páginas privadas no se renderizan en el servidor con la sesión del alumno (guía front §5.1).
export class HttpStudentRepository implements StudentRepository {
  constructor(private readonly http: AxiosInstance) {}

  async overview(): Promise<Overview> {
    const { data } = await this.http.get<StudentOverviewResponse>("/api/v1/me/overview");
    return toOverview(data);
  }
}
