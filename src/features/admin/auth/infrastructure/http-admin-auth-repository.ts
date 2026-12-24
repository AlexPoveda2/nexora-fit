import type { AxiosInstance } from "axios";

import { AppError } from "@/shared/domain/errors";
import type { components } from "@/shared/infrastructure/api/schema";

import type { Admin, AdminAuthRepository, LoginOutcome } from "../application/ports";

type Schemas = components["schemas"];
type AdminLoginRequest = Schemas["AdminLoginRequest"];
type AdminLoginResponse = Schemas["AdminLoginResponse"];
type VerifyAdminOtpRequest = Schemas["VerifyAdminOtpRequest"];
type AdminPasswordForgotRequest = Schemas["AdminPasswordForgotRequest"];
type AdminPasswordResetRequest = Schemas["AdminPasswordResetRequest"];
type AdminPasswordChangeRequest = Schemas["AdminPasswordChangeRequest"];
type AdminMeResponse = Schemas["AdminMeResponse"];

// Login del panel (endpoints §10.1). Solo se usa en el navegador: las cookies nxf_admin y
// nxf_admin_device las pone la API a través del proxy de Next (guía front §5.4).
export class HttpAdminAuthRepository implements AdminAuthRepository {
  constructor(private readonly http: AxiosInstance) {}

  async login(email: string, password: string, captchaToken: string): Promise<LoginOutcome> {
    const body: AdminLoginRequest = { email, password, turnstile_token: captchaToken };
    const { data } = await this.http.post<AdminLoginResponse>("/api/v1/admin/auth/login", body);
    if (data.status === "signed_in") return { status: "signed_in" };
    // Sin id no hay cómo mandar el código: es un error de contrato, no de la persona.
    if (!data.challenge_id) throw new AppError("UNKNOWN", 500);
    return { status: "code_required", challengeId: data.challenge_id };
  }

  async verifyOtp(challengeId: string, code: string): Promise<void> {
    const body: VerifyAdminOtpRequest = { challenge_id: challengeId, code };
    await this.http.post("/api/v1/admin/auth/verify-otp", body);
  }

  async requestPasswordLink(email: string, captchaToken: string): Promise<void> {
    const body: AdminPasswordForgotRequest = { email, turnstile_token: captchaToken };
    // El 202 trae siempre el mismo mensaje; la UI muestra el suyo.
    await this.http.post("/api/v1/admin/auth/password/forgot", body);
  }

  async resetPassword(token: string, password: string): Promise<void> {
    const body: AdminPasswordResetRequest = { token, password };
    await this.http.post("/api/v1/admin/auth/password/reset", body);
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const body: AdminPasswordChangeRequest = {
      current_password: currentPassword,
      new_password: newPassword,
    };
    await this.http.post("/api/v1/admin/me/password", body);
  }

  async me(): Promise<Admin> {
    const { data } = await this.http.get<AdminMeResponse>("/api/v1/admin/me");
    return { id: data.id, email: data.email, name: data.name };
  }

  async logout(): Promise<void> {
    await this.http.post("/api/v1/admin/auth/logout");
  }
}
