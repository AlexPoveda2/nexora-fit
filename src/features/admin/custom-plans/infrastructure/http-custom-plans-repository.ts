import type { AxiosInstance } from "axios";

import type { components } from "@/shared/infrastructure/api/schema";

import type { CustomPlansRepository } from "../application/ports";
import {
  isAccessStatus,
  isPaymentStatus,
  type CustomPlan,
  type NewCustomPlan,
  type StudentMatches,
} from "../domain/custom-plan";

type Schemas = components["schemas"];
type CustomPlanResponse = Schemas["CustomPlanResponse"];
type CreateCustomPlanRequest = Schemas["CreateCustomPlanRequest"];
type KeySearchRequest = Schemas["KeySearchRequest"];
type KeyPageResponse = Schemas["KeyPageResponse"];

/** Pocos resultados: el buscador es para elegir a una persona, no para listar. */
export const STUDENT_SEARCH_LIMIT = 8;

export function toCustomPlan(data: CustomPlanResponse): CustomPlan {
  return {
    id: data.id,
    planSlug: data.plan_slug,
    name: data.name,
    published: data.published,
    accessDays: data.access_days,
    student: data.student
      ? {
          keyId: data.student.key_id,
          publicId: data.student.public_id,
          name: data.student.name,
          email: data.student.email,
        }
      : null,
    orderReference: data.order_reference,
    // En OpenAPI es texto libre; un estado que el front no conoce no se inventa.
    paymentStatus:
      data.payment_status && isPaymentStatus(data.payment_status) ? data.payment_status : null,
    priceCop: data.price_cop,
    creditCop: data.credit_cop,
    totalCop: data.total_cop,
    paymentLinkUrl: data.payment_link_url,
    paymentLinkExpiresAt: data.payment_link_expires_at,
    createdAt: data.created_at,
    accessStatus:
      data.access_status && isAccessStatus(data.access_status) ? data.access_status : null,
    awaitingSince: data.awaiting_since,
    accessExpiresAt: data.access_expires_at,
    renewal: data.renewal,
  };
}

// Panel de admin: la cookie nxf_admin viaja por el proxy /api/v1 (guía front §5.4).
export class HttpCustomPlansRepository implements CustomPlansRepository {
  constructor(private readonly http: AxiosInstance) {}

  async searchStudents(q: string): Promise<StudentMatches> {
    const body: KeySearchRequest = { q, page: 1, page_size: STUDENT_SEARCH_LIMIT };
    const { data } = await this.http.post<KeyPageResponse>("/api/v1/admin/keys/search", body);
    return {
      items: data.items.map((item) => ({
        keyId: item.id,
        publicId: item.public_id,
        name: item.name,
        email: item.email,
        active: item.active,
      })),
      total: data.total,
    };
  }

  async create(input: NewCustomPlan): Promise<CustomPlan> {
    // Duración (365 días), vencimiento del link (72 h) y deporte (GEN) quedan con los valores de
    // la API: el formulario de Sam tiene 3 campos (endpoints §10.2).
    const body: Pick<CreateCustomPlanRequest, "key_id" | "name" | "price_cop"> = {
      key_id: input.keyId,
      name: input.name,
      price_cop: input.priceCop,
    };
    const { data } = await this.http.post<CustomPlanResponse>("/api/v1/admin/custom-plans", body);
    return toCustomPlan(data);
  }

  async list(): Promise<CustomPlan[]> {
    const { data } = await this.http.get<CustomPlanResponse[]>("/api/v1/admin/custom-plans");
    return data.map(toCustomPlan);
  }

  async listAwaiting(): Promise<CustomPlan[]> {
    const { data } = await this.http.get<CustomPlanResponse[]>("/api/v1/admin/custom-plans", {
      params: { access_status: "awaiting_authorization" },
    });
    return data.map(toCustomPlan);
  }

  async get(id: string): Promise<CustomPlan> {
    const { data } = await this.http.get<CustomPlanResponse>(
      `/api/v1/admin/custom-plans/${encodeURIComponent(id)}`,
    );
    return toCustomPlan(data);
  }

  async renewLink(id: string): Promise<CustomPlan> {
    // Sin cuerpo: el link nuevo vence a las 72 h por defecto, como el primero.
    const { data } = await this.http.post<CustomPlanResponse>(
      `/api/v1/admin/custom-plans/${encodeURIComponent(id)}/payment-link`,
    );
    return toCustomPlan(data);
  }

  async authorize(id: string): Promise<CustomPlan> {
    const { data } = await this.http.post<CustomPlanResponse>(
      `/api/v1/admin/custom-plans/${encodeURIComponent(id)}/authorize`,
    );
    return toCustomPlan(data);
  }
}
