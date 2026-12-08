import type { AccessRepository, RedeemResult } from "@/features/access/application/ports";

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
};

/** Acceso en memoria: guarda los códigos, correos, tokens de captcha y tokens de enlace con que se intentó. */
export class FakeAccessRepository implements AccessRepository {
  readonly redeemed: { code: string; captchaToken?: string }[] = [];
  readonly recovered: { email: string; captchaToken: string }[] = [];
  readonly magicLinks: string[] = [];

  private readonly redeemResult: RedeemResult;
  private readonly redeemErrors: (Error | undefined)[];
  private readonly recoverErrors: (Error | undefined)[];
  private readonly magicLinkErrors: (Error | undefined)[];

  constructor({
    redeemResult = { studentName: "Laura", replacedOldestDevice: false },
    redeemErrors = [],
    recoverErrors = [],
    magicLinkErrors = [],
  }: FakeAccessOptions = {}) {
    this.redeemResult = redeemResult;
    this.redeemErrors = redeemErrors;
    this.recoverErrors = recoverErrors;
    this.magicLinkErrors = magicLinkErrors;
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
}
