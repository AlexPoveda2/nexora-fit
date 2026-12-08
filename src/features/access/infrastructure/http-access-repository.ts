import type { AxiosInstance } from "axios";

import type { components } from "@/shared/infrastructure/api/schema";

import type { AccessRepository, RedeemResult } from "../application/ports";

type Schemas = components["schemas"];
type RedeemCodeRequest = Schemas["RedeemCodeRequest"];
type RedeemCodeResponse = Schemas["RedeemCodeResponse"];
type RecoverAccessRequest = Schemas["RecoverAccessRequest"];
type RedeemMagicLinkRequest = Schemas["RedeemMagicLinkRequest"];

function toRedeemResult(response: RedeemCodeResponse): RedeemResult {
  return { studentName: response.name, replacedOldestDevice: response.replaced_oldest_device };
}

// Mismas rutas con /api/v1 completo que los demás repositorios. Solo se usa en el navegador: la
// cookie nxf_session la pone la API a través del proxy de Next (guía front §5.4).
export class HttpAccessRepository implements AccessRepository {
  constructor(private readonly http: AxiosInstance) {}

  async redeem(code: string, captchaToken?: string): Promise<RedeemResult> {
    const body: RedeemCodeRequest = { code, turnstile_token: captchaToken ?? null };
    const { data } = await this.http.post<RedeemCodeResponse>("/api/v1/access/redeem", body);
    return toRedeemResult(data);
  }

  async recover(email: string, captchaToken: string): Promise<void> {
    const body: RecoverAccessRequest = { email, turnstile_token: captchaToken };
    // El 202 trae siempre el mismo mensaje; la UI muestra el suyo (spec RecoverForm).
    await this.http.post("/api/v1/access/recover", body);
  }

  async redeemMagicLink(token: string): Promise<RedeemResult> {
    const body: RedeemMagicLinkRequest = { token };
    const { data } = await this.http.post<RedeemCodeResponse>("/api/v1/access/magic-link", body);
    return toRedeemResult(data);
  }
}
