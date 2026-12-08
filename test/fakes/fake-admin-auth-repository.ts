import type { Admin, AdminAuthRepository } from "@/features/admin/auth/application/ports";

export const sampleAdmin: Admin = {
  id: "506eb9ca-2d4e-415c-b99d-c8e3072cb87f",
  email: "sam@example.com",
  name: "Sam",
};

export const SAMPLE_CHALLENGE_ID = "6f1c2d1e-7b4a-4c55-9d3e-2a1b0c9d8e7f";

type FakeAdminAuthOptions = {
  /** Errores sucesivos de cada paso; `undefined` en la lista = ese intento sale bien. */
  loginErrors?: (Error | undefined)[];
  linkErrors?: (Error | undefined)[];
  otpErrors?: (Error | undefined)[];
  /** Lo que responde `me`; un `Error` hace que falle. */
  admin?: Admin | Error;
  logoutErrors?: (Error | undefined)[];
};

/** Login del panel en memoria: guarda con qué se llamó cada paso. */
export class FakeAdminAuthRepository implements AdminAuthRepository {
  readonly logins: { email: string; captchaToken: string }[] = [];
  readonly links: string[] = [];
  readonly otps: { challengeId: string; code: string }[] = [];
  logouts = 0;

  private readonly loginErrors: (Error | undefined)[];
  private readonly linkErrors: (Error | undefined)[];
  private readonly otpErrors: (Error | undefined)[];
  private readonly admin: Admin | Error;
  private readonly logoutErrors: (Error | undefined)[];

  constructor({
    loginErrors = [],
    linkErrors = [],
    otpErrors = [],
    admin = sampleAdmin,
    logoutErrors = [],
  }: FakeAdminAuthOptions = {}) {
    this.loginErrors = loginErrors;
    this.linkErrors = linkErrors;
    this.otpErrors = otpErrors;
    this.admin = admin;
    this.logoutErrors = logoutErrors;
  }

  async requestLogin(email: string, captchaToken: string): Promise<void> {
    const error = this.loginErrors[this.logins.length];
    this.logins.push({ email, captchaToken });
    if (error) throw error;
  }

  async verifyLink(token: string): Promise<string> {
    const error = this.linkErrors[this.links.length];
    this.links.push(token);
    if (error) throw error;
    return SAMPLE_CHALLENGE_ID;
  }

  async verifyOtp(challengeId: string, code: string): Promise<void> {
    const error = this.otpErrors[this.otps.length];
    this.otps.push({ challengeId, code });
    if (error) throw error;
  }

  async me(): Promise<Admin> {
    if (this.admin instanceof Error) throw this.admin;
    return this.admin;
  }

  async logout(): Promise<void> {
    const error = this.logoutErrors[this.logouts];
    this.logouts += 1;
    if (error) throw error;
  }
}
