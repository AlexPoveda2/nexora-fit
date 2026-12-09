import type { AxiosInstance } from "axios";

import type { components, operations } from "@/shared/infrastructure/api/schema";

import type { DirectAccessRepository } from "../application/ports";
import type {
  BuyerQuestionnaire,
  DirectAccessPage,
  DirectAccessQuery,
} from "../domain/direct-access";

type Schemas = components["schemas"];
type PageResponse = Schemas["DirectAccessPageResponse"];
type QuestionnaireResponse = Schemas["QuestionnaireResponse"];
type ListParams = NonNullable<
  operations["list_direct_access_api_v1_admin_direct_access_get"]["parameters"]["query"]
>;

function toQuestionnaire(data: QuestionnaireResponse): BuyerQuestionnaire {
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

// Panel de admin: la cookie nxf_admin viaja por el proxy /api/v1 (guía front §5.4). La respuesta
// trae datos de salud: este adaptador no registra nada de ella.
export class HttpDirectAccessRepository implements DirectAccessRepository {
  constructor(private readonly http: AxiosInstance) {}

  async list(query: DirectAccessQuery, pageSize: number): Promise<DirectAccessPage> {
    const params: ListParams = { page: query.page, page_size: pageSize };
    if (query.q) params.q = query.q;
    if (query.active !== "all") params.active = query.active === "active";
    const { data } = await this.http.get<PageResponse>("/api/v1/admin/direct-access", { params });
    return {
      items: data.items.map((item) => ({
        keyId: item.key_id,
        publicId: item.public_id,
        name: item.name,
        email: item.email,
        whatsapp: item.whatsapp,
        active: item.active,
        expiresAt: item.expires_at,
        daysLeft: item.days_left,
        questionnaire: item.questionnaire ? toQuestionnaire(item.questionnaire) : null,
      })),
      total: data.total,
      page: data.page,
      pageSize: data.page_size,
    };
  }
}
