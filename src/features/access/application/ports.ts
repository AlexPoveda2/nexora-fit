/** Lo que devuelve la API al abrir la sesión del alumno (código o enlace mágico). */
export type RedeemResult = {
  studentName: string;
  /** Se cerró la sesión más antigua porque la llave ya tenía 3 dispositivos (planeación §5.5). */
  replacedOldestDevice: boolean;
};

export interface AccessRepository {
  /**
   * Abre la sesión del alumno con un código ya normalizado (`POST /access/redeem`). Falla con
   * `INVALID_CODE`, con `CAPTCHA_REQUIRED` tras 5 fallos desde la misma IP (hay que repetir con
   * `captchaToken`) o con `RATE_LIMITED`.
   */
  redeem(code: string, captchaToken?: string): Promise<RedeemResult>;
}
