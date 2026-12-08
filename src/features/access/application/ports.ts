/** Lo que devuelve la API al abrir la sesión del alumno (código o enlace mágico). */
export type RedeemResult = {
  studentName: string;
  /** Se cerró la sesión más antigua porque la llave ya tenía 3 dispositivos (planeación §5.5). */
  replacedOldestDevice: boolean;
};

/** El alumno de la sesión actual (`GET /me`). */
export type Student = {
  name: string;
  /** También es la marca de agua de los videos (planeación §7.7). */
  email: string;
  /** ID corto para soporte (`A7K4Q9`). */
  publicId: string;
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
  /**
   * «¿Perdiste tu código?» (`POST /access/recover`): si el correo tiene compras, la API envía el
   * código y un enlace para entrar. Resuelve igual exista o no el correo (no revela quién compró,
   * planeación §5.6). Falla con `CAPTCHA_REQUIRED` si el token no es válido (uno nuevo por
   * intento) o con `RATE_LIMITED` (10 pedidos por hora desde la misma IP).
   */
  recover(email: string, captchaToken: string): Promise<void>;
  /**
   * Abre la sesión con el token del enlace del correo (`POST /access/magic-link`). El token dura
   * 30 min y sirve una sola vez: vencido, usado o inexistente falla con `INVALID_TOKEN` (401).
   */
  redeemMagicLink(token: string): Promise<RedeemResult>;
  /**
   * El alumno de la sesión (`GET /me`). Sin sesión, revocada o con el acceso vencido falla con
   * `UNAUTHENTICATED` (401), que el manejo global lleva a `/acceder`.
   */
  me(): Promise<Student>;
  /**
   * Cierra la sesión de este dispositivo (`POST /me/logout`). Siempre termina bien aunque la
   * sesión ya no sirva: la API la revoca igual y borra la cookie.
   */
  logout(): Promise<void>;
  /**
   * Cierra las demás sesiones de la llave y deja abierta esta (`POST /me/sessions/revoke-others`).
   * Falla con `UNAUTHENTICATED` si esta sesión ya no vale.
   */
  revokeOthers(): Promise<void>;
}
