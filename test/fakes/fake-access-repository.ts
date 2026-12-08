import type { AccessRepository, RedeemResult } from "@/features/access/application/ports";

type FakeAccessOptions = {
  /** Lo que responde `redeem` si no falla. */
  redeemResult?: RedeemResult;
  /**
   * Errores sucesivos de `redeem` (p. ej. `CAPTCHA_REQUIRED` y luego nada, para probar que el
   * segundo intento lleva el captcha). `undefined` en la lista = ese intento entra.
   */
  redeemErrors?: (Error | undefined)[];
};

/** Acceso en memoria: guarda los códigos y tokens de captcha con que se intentó entrar. */
export class FakeAccessRepository implements AccessRepository {
  readonly redeemed: { code: string; captchaToken?: string }[] = [];

  private readonly redeemResult: RedeemResult;
  private readonly redeemErrors: (Error | undefined)[];

  constructor({
    redeemResult = { studentName: "Laura", replacedOldestDevice: false },
    redeemErrors = [],
  }: FakeAccessOptions = {}) {
    this.redeemResult = redeemResult;
    this.redeemErrors = redeemErrors;
  }

  async redeem(code: string, captchaToken?: string): Promise<RedeemResult> {
    const error = this.redeemErrors[this.redeemed.length];
    this.redeemed.push({ code, captchaToken });
    if (error) throw error;
    return this.redeemResult;
  }
}
