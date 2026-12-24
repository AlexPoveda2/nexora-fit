import type { AxiosInstance } from "axios";

import { isPurchaseLevel } from "@/shared/domain/purchase-levels";
import type { components } from "@/shared/infrastructure/api/schema";

import type { KeySearchQuery, KeysRepository } from "../application/ports";
import type { KeyDetail, KeyPage, KeyQuestionnaire, KeySummary } from "../domain/key";
import type {
  ContactChanges,
  CourtesyInput,
  PlanOption,
  RegenerateResult,
} from "../domain/key-actions";

type Schemas = components["schemas"];
type SummaryResponse = Schemas["KeySummarySchema"];
type DetailResponse = Schemas["KeyDetailResponse"];
type QuestionnaireResponse = Schemas["QuestionnaireResponse"];

function toSummary(data: SummaryResponse): KeySummary {
  return {
    id: data.id,
    publicId: data.public_id,
    name: data.name,
    email: data.email,
    whatsapp: data.whatsapp,
    createdAt: data.created_at,
    active: data.active,
    expiresAt: data.expires_at,
  };
}

function toQuestionnaire(data: QuestionnaireResponse): KeyQuestionnaire {
  return {
    goal: data.goal,
    sports: data.sports,
    level: data.level,
    daysAvailable: data.days_available,
    injuries: data.injuries,
    equipment: data.equipment,
    age: data.age,
    submittedAt: data.submitted_at,
    updatedAt: data.updated_at,
  };
}

function toDetail(data: DetailResponse): KeyDetail {
  return {
    ...toSummary(data),
    entitlements: data.entitlements.map((e) => ({
      id: e.id,
      type: e.type,
      plan: e.plan
        ? { id: e.plan.id, slug: e.plan.slug, name: e.plan.name, isCustom: e.plan.is_custom }
        : null,
      order: e.order ? { id: e.order.id, reference: e.order.reference } : null,
      startsAt: e.starts_at,
      endsAt: e.ends_at,
      revoked: e.revoked,
      active: e.active,
      // Un nivel que el front no conoce se muestra como sin nivel (todos).
      level: isPurchaseLevel(e.level) ? e.level : null,
      awaitingAuthorizationSince: e.awaiting_authorization_since,
    })),
    sessions: data.sessions.map((s) => ({
      id: s.id,
      device: s.device,
      ip: s.ip,
      createdAt: s.created_at,
      lastUsedAt: s.last_used_at,
    })),
    orders: data.orders.map((o) => ({
      id: o.id,
      reference: o.reference,
      status: o.status,
      productName: o.product?.name ?? null,
      amountCop: o.amount_cop,
      createdAt: o.created_at,
      approvedAt: o.approved_at,
    })),
    ordersTruncated: data.orders_truncated,
    credits: data.credits.map((c) => ({
      id: c.id,
      kind: c.kind,
      amountCop: c.amount_cop,
      expiresAt: c.expires_at,
      state: c.state,
      origin: c.origin ? { id: c.origin.id, reference: c.origin.reference } : null,
      usedBy: c.used_by ? { id: c.used_by.id, reference: c.used_by.reference } : null,
    })),
    questionnaire: data.questionnaire ? toQuestionnaire(data.questionnaire) : null,
  };
}

// Panel de admin: la cookie nxf_admin viaja por el proxy /api/v1 (guía front §5.4). La búsqueda
// va por POST porque el texto puede ser un código de acceso (contrato §10.7), y el detalle trae
// datos de salud: este adaptador no registra nada de ninguno de los dos.
export class HttpKeysRepository implements KeysRepository {
  constructor(private readonly http: AxiosInstance) {}

  async search(query: KeySearchQuery, pageSize: number): Promise<KeyPage> {
    const body: Schemas["KeySearchRequest"] = { page: query.page, page_size: pageSize };
    if (query.q) body.q = query.q;
    const { data } = await this.http.post<Schemas["KeyPageResponse"]>(
      "/api/v1/admin/keys/search",
      body,
    );
    return {
      items: data.items.map(toSummary),
      total: data.total,
      page: data.page,
      pageSize: data.page_size,
      byCode: data.by_code,
    };
  }

  async get(id: string): Promise<KeyDetail> {
    const { data } = await this.http.get<DetailResponse>(keyUrl(id));
    return toDetail(data);
  }

  async updateContact(id: string, changes: ContactChanges): Promise<KeySummary> {
    const body: Schemas["UpdateKeyRequest"] = { ...changes };
    const { data } = await this.http.patch<SummaryResponse>(keyUrl(id), body);
    return toSummary(data);
  }

  async resendCode(id: string): Promise<{ email: string }> {
    const { data } = await this.http.post<Schemas["ResendCodeResponse"]>(
      `${keyUrl(id)}/resend-code`,
    );
    return { email: data.email };
  }

  async regenerateCode(id: string): Promise<RegenerateResult> {
    const { data } = await this.http.post<Schemas["RegenerateCodeResponse"]>(
      `${keyUrl(id)}/regenerate-code`,
    );
    return {
      email: data.email,
      emailSent: data.email_sent,
      revokedSessions: data.revoked_sessions,
    };
  }

  async closeSessions(id: string, sessionId?: string): Promise<number> {
    const url = sessionId
      ? `${keyUrl(id)}/sessions/${encodeURIComponent(sessionId)}`
      : `${keyUrl(id)}/sessions`;
    const { data } = await this.http.delete<Schemas["RevokedSessionsResponse"]>(url);
    return data.revoked_sessions;
  }

  async grantCourtesy(id: string, input: CourtesyInput): Promise<KeyDetail> {
    const body: Schemas["GrantEntitlementRequest"] = { type: input.type, days: input.days };
    if (input.type === "plan" && input.plan) body.plan_id = input.plan.id;
    if (input.type === "plan" && input.level) body.level = input.level;
    const { data } = await this.http.post<DetailResponse>(`${keyUrl(id)}/entitlements`, body);
    return toDetail(data);
  }

  async updateEntitlement(
    entitlementId: string,
    change: { until: string } | { revoked: true },
  ): Promise<KeyDetail> {
    const body: Schemas["UpdateEntitlementRequest"] = { ...change };
    const { data } = await this.http.patch<DetailResponse>(
      `/api/v1/admin/entitlements/${encodeURIComponent(entitlementId)}`,
      body,
    );
    return toDetail(data);
  }

  async plans(): Promise<PlanOption[]> {
    const { data } = await this.http.get<Schemas["PlanSummaryResponse"][]>("/api/v1/admin/plans");
    return data.map((plan) => ({
      id: plan.id,
      name: plan.name,
      isCustom: plan.is_custom,
      keyId: plan.key_id,
    }));
  }
}

const keyUrl = (id: string) => `/api/v1/admin/keys/${encodeURIComponent(id)}`;
