import type { AccessRepository, RedeemResult, Student } from "@/features/access/application/ports";

export const sampleStudent: Student = {
  name: "Laura Prueba",
  email: "laura@correo.com",
  publicId: "A7K4Q9",
};

type FakeAccessOptions = {
  /** Lo que responde `redeem` si no falla. */
  redeemResult?: RedeemResult;
  /**
   * Errores sucesivos de `redeem` (p. ej. `CAPTCHA_REQUIRED` y luego nada, para probar que el
   * segundo intento lleva el captcha). `undefined` en la lista = ese intento entra.
   */
  redeemErrors?: (Error | undefined)[];
  /** Errores sucesivos de `recover`, igual que `redeemErrors`. */
  recoverErrors?: (Error | undefined)[];
  /** Errores sucesivos de `redeemMagicLink`, igual que `redeemErrors`. */
  magicLinkErrors?: (Error | undefined)[];
  /** Lo que responde `me`; un `Error` hace que falle. */
  student?: Student | Error;
  /** Errores sucesivos de `logout` y de `revokeOthers`, igual que `redeemErrors`. */
  logoutErrors?: (Error | undefined)[];
  revokeOthersErrors?: (Error | undefined)[];
};

/** Acceso en memoria: guarda los códigos, correos, tokens de captcha y tokens de enlace con que se intentó. */
export class FakeAccessRepository implements AccessRepository {
  readonly redeemed: { code: string; captchaToken?: string }[] = [];
  readonly recovered: { email: string; captchaToken: string }[] = [];
  readonly magicLinks: string[] = [];
  /** Veces que se llamó a cada una. */
  meCalls = 0;
  logouts = 0;
  revokeOthersCalls = 0;

  private readonly redeemResult: RedeemResult;
  private readonly redeemErrors: (Error | undefined)[];
  private readonly recoverErrors: (Error | undefined)[];
  private readonly magicLinkErrors: (Error | undefined)[];
  private readonly student: Student | Error;
  private readonly logoutErrors: (Error | undefined)[];
  private readonly revokeOthersErrors: (Error | undefined)[];

  constructor({
    redeemResult = { studentName: "Laura", replacedOldestDevice: false },
    redeemErrors = [],
    recoverErrors = [],
    magicLinkErrors = [],
    student = sampleStudent,
    logoutErrors = [],
    revokeOthersErrors = [],
  }: FakeAccessOptions = {}) {
    this.redeemResult = redeemResult;
    this.redeemErrors = redeemErrors;
    this.recoverErrors = recoverErrors;
    this.magicLinkErrors = magicLinkErrors;
    this.student = student;
    this.logoutErrors = logoutErrors;
    this.revokeOthersErrors = revokeOthersErrors;
  }

  async redeem(code: string, captchaToken?: string): Promise<RedeemResult> {
    const error = this.redeemErrors[this.redeemed.length];
    this.redeemed.push({ code, captchaToken });
    if (error) throw error;
    return this.redeemResult;
  }

  async recover(email: string, captchaToken: string): Promise<void> {
    const error = this.recoverErrors[this.recovered.length];
    this.recovered.push({ email, captchaToken });
    if (error) throw error;
  }

  async redeemMagicLink(token: string): Promise<RedeemResult> {
    const error = this.magicLinkErrors[this.magicLinks.length];
    this.magicLinks.push(token);
    if (error) throw error;
    return this.redeemResult;
  }

  async me(): Promise<Student> {
    this.meCalls += 1;
    if (this.student instanceof Error) throw this.student;
    return this.student;
  }

  async logout(): Promise<void> {
    const error = this.logoutErrors[this.logouts];
    this.logouts += 1;
    if (error) throw error;
  }

  async revokeOthers(): Promise<void> {
    const error = this.revokeOthersErrors[this.revokeOthersCalls];
    this.revokeOthersCalls += 1;
    if (error) throw error;
  }
}
