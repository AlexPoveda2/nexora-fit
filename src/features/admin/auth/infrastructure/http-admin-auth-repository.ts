import type { AxiosInstance } from "axios";

import type { components } from "@/shared/infrastructure/api/schema";

import type { Admin, AdminAuthRepository } from "../application/ports";

type Schemas = components["schemas"];
type AdminLoginRequest = Schemas["AdminLoginRequest"];
type VerifyAdminLinkRequest = Schemas["VerifyAdminLinkRequest"];
type VerifyAdminLinkResponse = Schemas["VerifyAdminLinkResponse"];
type VerifyAdminOtpRequest = Schemas["VerifyAdminOtpRequest"];
type AdminMeResponse = Schemas["AdminMeResponse"];

// Login del panel (endpoints §10.1). Solo se usa en el navegador: la cookie nxf_admin la pone la
// API a través del proxy de Next (guía front §5.4).
export class HttpAdminAuthRepository implements AdminAuthRepository {
  constructor(private readonly http: AxiosInstance) {}

  async requestLogin(email: string, captchaToken: string): Promise<void> {
    const body: AdminLoginRequest = { email, turnstile_token: captchaToken };
    // El 202 trae siempre el mismo mensaje; la UI muestra el suyo.
    await this.http.post("/api/v1/admin/auth/login", body);
  }

  async verifyLink(token: string): Promise<string> {
    const body: VerifyAdminLinkRequest = { token };
    const { data } = await this.http.post<VerifyAdminLinkResponse>(
      "/api/v1/admin/auth/verify-link",
      body,
    );
    return data.challenge_id;
  }

  async verifyOtp(challengeId: string, code: string): Promise<void> {
    const body: VerifyAdminOtpRequest = { challenge_id: challengeId, code };
    await this.http.post("/api/v1/admin/auth/verify-otp", body);
  }

  async me(): Promise<Admin> {
    const { data } = await this.http.get<AdminMeResponse>("/api/v1/admin/me");
    return { id: data.id, email: data.email, name: data.name };
  }

  async logout(): Promise<void> {
    await this.http.post("/api/v1/admin/auth/logout");
  }
}
