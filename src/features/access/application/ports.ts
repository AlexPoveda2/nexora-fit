/** Lo que devuelve la API al abrir la sesión del alumno (código o enlace mágico). */
export type RedeemResult = {
  studentName: string;
  /** Se cerró la sesión más antigua porque la llave ya tenía 3 dispositivos (planeación §5.5). */
  replacedOldestDevice: boolean;
};

export interface AccessRepository {
  /**
   * Abre la sesión del alumno con un código ya normalizado (`POST /access/redeem`). Falla con:
   * - `INVALID_CODE` si no existe.
   * - `CAPTCHA_REQUIRED` desde el 5.º fallo en 15 min desde la misma IP: los siguientes intentos
   *   fallidos necesitan `captchaToken`, uno nuevo cada vez (un token de Turnstile sirve una sola
   *   vez). Un código correcto entra aunque no lleve captcha.
   * - `RATE_LIMITED` con 30 fallos en una hora.
   */
  redeem(code: string, captchaToken?: string): Promise<RedeemResult>;
}
