/** El admin de la sesión del panel (`GET /admin/me`). */
export type Admin = {
  id: string;
  email: string;
  name: string;
};

export interface AdminAuthRepository {
  /**
   * Paso 1 (`POST /admin/auth/login`): si el correo es de un admin, la API le envía un enlace al
   * panel. Resuelve igual sea o no un admin (no revela quién lo es). Falla con
   * `CAPTCHA_REQUIRED` si el token de Turnstile no sirve (uno nuevo por intento) o con
   * `RATE_LIMITED`.
   */
  requestLogin(email: string, captchaToken: string): Promise<void>;
  /**
   * Paso 2 (`POST /admin/auth/verify-link`): valida el token del enlace (un solo uso, 30 min) y
   * envía al mismo correo un código de 6 dígitos. Devuelve el id del desafío para el paso 3.
   * Falla con `INVALID_TOKEN` (401) si el enlace venció, se usó o no existe, y con
   * `CODE_NOT_SENT` (503) si el correo con el código no salió: el enlace ya se gastó.
   */
  verifyLink(token: string): Promise<string>;
  /**
   * Paso 3 (`POST /admin/auth/verify-otp`): con el código correcto la API pone la cookie
   * `nxf_admin` (12 h). Falla con `INVALID_CODE` (401) si el código es equivocado, venció
   * (10 min), ya se usó o se acabaron los 5 intentos, sin distinguir el motivo.
   */
  verifyOtp(challengeId: string, code: string): Promise<void>;
  /** El admin de la sesión (`GET /admin/me`). Sin sesión o vencida: `UNAUTHENTICATED` (401). */
  me(): Promise<Admin>;
  /**
   * Cierra la sesión del panel (`POST /admin/auth/logout`). Siempre termina bien aunque la sesión
   * ya no sirva: la API la revoca igual y borra la cookie.
   */
  logout(): Promise<void>;
}
