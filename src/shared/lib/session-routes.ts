import { AppError } from "@/shared/domain/errors";

import { STUDENT_HOME_PATH } from "./student-session";

// Qué páginas exigen una sesión y a qué login se va sin ella (guía front §5.3, planeación front
// §6). Lo usan middleware.ts (sin la cookie) y el manejo global de 401 de core/providers.tsx
// (con la cookie, pero la API ya no la acepta).

/** Login del alumno: entrar con el código o con el enlace del correo. */
export const STUDENT_LOGIN_PATH = "/acceder";

/**
 * Login del panel: correo y contraseña, y el código del mes en un dispositivo nuevo (planeación
 * front §2.3, politicas.md `ADM-3`).
 */
export const ADMIN_LOGIN_PATH = "/admin/login";
/** Pedir el enlace de la contraseña y, con su token, crearla. Se usa sin sesión. */
export const ADMIN_PASSWORD_PATH = "/admin/contrasena";
/** Inicio del panel, a donde se llega al entrar. */
export const ADMIN_HOME_PATH = "/admin";

type SessionGuard = {
  /** Prefijo de las rutas protegidas: la ruta exacta y todo lo que cuelga de ella. */
  prefix: string;
  /** Cookie `httpOnly` de la sesión. El middleware solo mira si existe, no si es válida. */
  cookie: string;
  login: string;
  /** Páginas bajo el prefijo que se usan sin sesión (además del login). */
  open?: readonly string[];
};

// El login del panel cuelga del mismo prefijo que protege: el middleware nunca lo redirige.
export const SESSION_GUARDS: readonly SessionGuard[] = [
  { prefix: STUDENT_HOME_PATH, cookie: "nxf_session", login: STUDENT_LOGIN_PATH },
  {
    prefix: ADMIN_HOME_PATH,
    cookie: "nxf_admin",
    login: ADMIN_LOGIN_PATH,
    open: [ADMIN_PASSWORD_PATH],
  },
];

function isUnder(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function guardFor(pathname: string): SessionGuard | undefined {
  return SESSION_GUARDS.find(({ prefix }) => isUnder(pathname, prefix));
}

/**
 * A dónde manda el middleware una página protegida cuando falta su cookie; `null` si la página
 * no es protegida o la cookie existe. No es seguridad: la cookie puede existir y estar revocada,
 * y eso lo resuelve el 401 de la API.
 */
export function loginRedirectFor(
  pathname: string,
  hasCookie: (name: string) => boolean,
): string | null {
  const guard = guardFor(pathname);
  if (!guard || isUnder(pathname, guard.login) || hasCookie(guard.cookie)) return null;
  if (guard.open?.some((path) => isUnder(pathname, path))) return null;
  return guard.login;
}

/** El login al que manda un 401 según la página donde ocurrió: el del panel en `/admin/**`. */
export function loginPathFor(pathname: string): string {
  return guardFor(pathname)?.login ?? STUDENT_LOGIN_PATH;
}

/**
 * La API ya no acepta la sesión: no vino la cookie, se cerró (en este u otro dispositivo) o venció
 * el acceso al plan. Es el 401 `UNAUTHENTICATED`; los demás 401 (`INVALID_CODE`,
 * `INVALID_TOKEN`) responden a un intento de entrar y los muestra el formulario.
 */
export function isSessionEnded(error: unknown): boolean {
  return error instanceof AppError && error.status === 401 && error.code === "UNAUTHENTICATED";
}
