import type {
  Admin,
  AdminAuthRepository,
  LoginOutcome,
} from "@/features/admin/auth/application/ports";

export const sampleAdmin: Admin = {
  id: "506eb9ca-2d4e-415c-b99d-c8e3072cb87f",
  email: "sam@example.com",
  name: "Sam",
};

export const SAMPLE_CHALLENGE_ID = "6f1c2d1e-7b4a-4c55-9d3e-2a1b0c9d8e7f";

type FakeAdminAuthOptions = {
  /** Errores sucesivos de cada paso; `undefined` en la lista = ese intento sale bien. */
  loginErrors?: (Error | undefined)[];
  otpErrors?: (Error | undefined)[];
  passwordLinkErrors?: (Error | undefined)[];
  resetErrors?: (Error | undefined)[];
  changeErrors?: (Error | undefined)[];
  /** El login pide el código del mes (dispositivo sin verificar) en vez de entrar ya. */
  codeRequired?: boolean;
  /** Lo que responde `me`; un `Error` hace que falle. */
  admin?: Admin | Error;
  logoutErrors?: (Error | undefined)[];
};

/** Login del panel en memoria: guarda con qué se llamó cada paso. */
export class FakeAdminAuthRepository implements AdminAuthRepository {
  readonly logins: { email: string; password: string; captchaToken: string }[] = [];
  readonly otps: { challengeId: string; code: string }[] = [];
  readonly passwordLinks: { email: string; captchaToken: string }[] = [];
  readonly resets: { token: string; password: string }[] = [];
  readonly changes: { currentPassword: string; newPassword: string }[] = [];
  logouts = 0;

  private readonly options: Required<Omit<FakeAdminAuthOptions, "admin">> & {
    admin: Admin | Error;
  };

  constructor({
    loginErrors = [],
    otpErrors = [],
    passwordLinkErrors = [],
    resetErrors = [],
    changeErrors = [],
    codeRequired = false,
    admin = sampleAdmin,
    logoutErrors = [],
  }: FakeAdminAuthOptions = {}) {
    this.options = {
      loginErrors,
      otpErrors,
      passwordLinkErrors,
      resetErrors,
      changeErrors,
      codeRequired,
      admin,
      logoutErrors,
    };
  }

  async login(email: string, password: string, captchaToken: string): Promise<LoginOutcome> {
    const error = this.options.loginErrors[this.logins.length];
    this.logins.push({ email, password, captchaToken });
    if (error) throw error;
    return this.options.codeRequired
      ? { status: "code_required", challengeId: SAMPLE_CHALLENGE_ID }
      : { status: "signed_in" };
  }

  async verifyOtp(challengeId: string, code: string): Promise<void> {
    const error = this.options.otpErrors[this.otps.length];
    this.otps.push({ challengeId, code });
    if (error) throw error;
  }

  async requestPasswordLink(email: string, captchaToken: string): Promise<void> {
    const error = this.options.passwordLinkErrors[this.passwordLinks.length];
    this.passwordLinks.push({ email, captchaToken });
    if (error) throw error;
  }

  async resetPassword(token: string, password: string): Promise<void> {
    const error = this.options.resetErrors[this.resets.length];
    this.resets.push({ token, password });
    if (error) throw error;
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const error = this.options.changeErrors[this.changes.length];
    this.changes.push({ currentPassword, newPassword });
    if (error) throw error;
  }

  async me(): Promise<Admin> {
    if (this.options.admin instanceof Error) throw this.options.admin;
    return this.options.admin;
  }

  async logout(): Promise<void> {
    const error = this.options.logoutErrors[this.logouts];
    this.logouts += 1;
    if (error) throw error;
  }
}
