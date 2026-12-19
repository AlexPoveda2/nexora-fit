// Sentry en el front (issue #186, guía front §15.1): errores no controlados en dev y prod, sin
// datos personales (guía §9.1). Sin DSN no se inicializa: local y CI siguen igual.
//
// Lo que nunca sale hacia Sentry:
// - La query y el fragmento de ninguna URL: los enlaces del alumno y del panel llevan ?token=.
// - El cuerpo, las cookies y los encabezados de la petición (la cookie es la sesión); solo queda
//   el User-Agent, para saber en qué celular o navegador falló.
// - Las migas de consola y de lo que se escribe en los campos.
// Sin Session Replay ni trazas de rendimiento: no se agregan esas integraciones.
import type { Breadcrumb, BrowserOptions, ErrorEvent, EventHint } from "@sentry/browser";

// Relativos: next.config.ts importa este archivo y ahí no se resuelve el alias @/.
import { AppError } from "../../domain/errors";
import { publicEnv } from "../public-env";

/** `https://x.com/acceder?token=abc#y` → `https://x.com/acceder`. Rutas relativas también. */
export function scrubUrl(url: string): string {
  return url.split(/[?#]/, 1)[0] ?? "";
}

/** Quita la query de las URLs que aparezcan dentro de un texto (mensajes de error y migas). */
function scrubUrlsInText(text: string): string {
  return text.replace(/(https?:\/\/[^\s?#"']*|\/[^\s?#"']*)[?#][^\s"']*/g, "$1");
}

const scrubbed = (value: unknown) => (typeof value === "string" ? scrubUrl(value) : value);

export function scrubEvent(event: ErrorEvent): ErrorEvent {
  if (event.request) {
    const { url, method, headers = {} } = event.request;
    const userAgent = Object.entries(headers).find(([name]) => /^user-agent$/i.test(name))?.[1];
    event.request = {
      url: url ? scrubUrl(url) : undefined,
      method,
      ...(userAgent && { headers: { "User-Agent": userAgent } }),
    };
  }
  delete event.user;
  if (event.transaction) event.transaction = scrubUrl(event.transaction);
  if (event.message) event.message = scrubUrlsInText(event.message);
  for (const exception of event.exception?.values ?? []) {
    if (exception.value) exception.value = scrubUrlsInText(exception.value);
    // Un script en línea tiene como archivo la URL de la página, con su ?token=.
    for (const frame of exception.stacktrace?.frames ?? []) {
      if (frame.filename) frame.filename = scrubUrl(frame.filename);
      if (frame.abs_path) frame.abs_path = scrubUrl(frame.abs_path);
    }
  }
  if (event.breadcrumbs) {
    event.breadcrumbs = event.breadcrumbs.flatMap((crumb) => scrubBreadcrumb(crumb) ?? []);
  }
  return event;
}

export function scrubBreadcrumb(crumb: Breadcrumb): Breadcrumb | null {
  if (crumb.category === "console" || crumb.category === "ui.input") return null;
  const data = crumb.data && { ...crumb.data };
  if (data) {
    for (const key of ["url", "from", "to"]) {
      if (key in data) data[key] = scrubbed(data[key]);
    }
  }
  return {
    ...crumb,
    ...(data && { data }),
    ...(crumb.message && { message: scrubUrlsInText(crumb.message) }),
  };
}

/** `https://llave@o1.ingest.us.sentry.io/2` → `https://o1.ingest.us.sentry.io` (CSP connect-src). */
export function sentryIngestOrigin(dsn: string | undefined): string | undefined {
  if (!dsn) return undefined;
  try {
    return new URL(dsn).origin;
  } catch {
    return undefined;
  }
}

/**
 * Qué datos recoge el SDK. Desde la versión 11, `sendDefaultPii` está obsoleto y no restringe
 * nada: lo que manda es `dataCollection`, cuyo valor por defecto lo recoge todo (usuario e IP,
 * cookies, encabezados, cuerpos, query, variables locales). Aquí se apaga todo salvo el
 * User-Agent; scrubEvent y scrubBreadcrumb filtran otra vez antes de enviar.
 */
export const DATA_COLLECTION = {
  userInfo: false, // además, Sentry no deduce la IP (infer_ip: "never")
  cookies: false,
  httpHeaders: { request: { allow: ["User-Agent"] }, response: false },
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false, // las variables locales podrían traer códigos o tokens
} satisfies NonNullable<BrowserOptions["dataCollection"]>;

/**
 * Último filtro antes de enviar (issue #204). Un `AppError` (error de la API o de red) no se manda:
 * su mensaje es el texto de la API (guía §15.1) y el back ya reporta los suyos. `reportError()` ya
 * los descarta en los límites de errores, pero una promesa rechazada sin atrapar llega directo por
 * `globalHandlersIntegration`; aquí se cubren las dos vías. El resto sale limpio (`scrubEvent`).
 */
export function beforeSend(event: ErrorEvent, hint?: EventHint): ErrorEvent | null {
  if (hint?.originalException instanceof AppError) return null;
  return scrubEvent(event);
}

/** Opciones comunes al navegador y al servidor; `undefined` si no hay DSN. */
export function sentryOptions() {
  const dsn = publicEnv.sentryDsn;
  if (!dsn) return undefined;
  return {
    dsn,
    environment: publicEnv.sentryEnvironment || "local",
    dataCollection: DATA_COLLECTION,
    beforeSend,
    beforeBreadcrumb: scrubBreadcrumb,
  };
}
