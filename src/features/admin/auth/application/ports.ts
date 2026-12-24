/** El admin de la sesión del panel (`GET /admin/me`). */
export type Admin = {
  id: string;
  email: string;
  name: string;
};

/**
 * Lo que responde el login: o ya entró (la cookie `nxf_admin` viene puesta), o es el primer
 * ingreso del mes en este dispositivo y falta el código que llegó al correo.
 */
export type LoginOutcome =
  { status: "signed_in" } | { status: "code_required"; challengeId: string };

export interface AdminAuthRepository {
  /**
   * Entrar con correo y contraseña (`POST /admin/auth/login`, politicas.md `ADM-3`). Falla con
   * `INVALID_CREDENTIALS` (401) sin decir si el correo es de un admin o si la contraseña es la
   * equivocada, `CAPTCHA_REQUIRED` (uno nuevo por intento), `RATE_LIMITED` o `CODE_NOT_SENT`
   * (503) si el código del mes no salió.
   */
  login(email: string, password: string, captchaToken: string): Promise<LoginOutcome>;
  /**
   * El código del mes (`POST /admin/auth/verify-otp`): con el código correcto la API pone la cookie
   * `nxf_admin` (12 h) y marca el dispositivo hasta fin de mes. Falla con `INVALID_CODE` (401) si
   * el código es equivocado, venció (10 min), ya se usó o se acabaron los 5 intentos, sin
   * distinguir el motivo.
   */
  verifyOtp(challengeId: string, code: string): Promise<void>;
  /**
   * «¿Olvidaste tu contraseña?», que también sirve para crearla la primera vez (`POST
   * /admin/auth/password/forgot`): si el correo es de un admin, la API le envía un enlace. Resuelve
   * igual sea o no un admin. Falla con `CAPTCHA_REQUIRED` o `RATE_LIMITED`.
   */
  requestPasswordLink(email: string, captchaToken: string): Promise<void>;
  /**
   * Guarda la contraseña con el token del enlace (`POST /admin/auth/password/reset`, un solo uso,
   * 30 min) y abre la sesión. Falla con `INVALID_TOKEN` (401) o `INVALID_PASSWORD` (422; el enlace
   * sigue sirviendo).
   */
  resetPassword(token: string, password: string): Promise<void>;
  /**
   * Cambia la contraseña desde el panel (`POST /admin/me/password`) y cierra las demás sesiones.
   * Falla con `WRONG_PASSWORD` (422) si la actual no coincide, `INVALID_PASSWORD` o `RATE_LIMITED`.
   */
  changePassword(currentPassword: string, newPassword: string): Promise<void>;
  /** El admin de la sesión (`GET /admin/me`). Sin sesión o vencida: `UNAUTHENTICATED` (401). */
  me(): Promise<Admin>;
  /**
   * Cierra la sesión del panel (`POST /admin/auth/logout`). Siempre termina bien aunque la sesión
   * ya no sirva: la API la revoca igual y borra la cookie.
   */
  logout(): Promise<void>;
}
