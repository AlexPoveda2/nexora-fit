// SDK del navegador (issue #186): @sentry/browser con solo las integraciones de errores, y no
// @sentry/nextjs, que con trazas y router sumaba ~90 kB a la primera carga de cada página.
// instrumentation-client.ts lo carga diferido, fuera del JS de la primera carga.
import {
  breadcrumbsIntegration,
  browserApiErrorsIntegration,
  captureException,
  dedupeIntegration,
  globalHandlersIntegration,
  httpContextIntegration,
  init,
  linkedErrorsIntegration,
} from "@sentry/browser";

import type { sentryOptions } from "./sentry";

let markReady: () => void = () => {};
/** Se resuelve cuando init corrió; sin DSN, nunca (no hay a dónde reportar). */
const ready = new Promise<void>((resolve) => (markReady = resolve));

/** Reporta el error cuando Sentry ya esté iniciado: un error de la primera carga no se pierde. */
export function captureWhenReady(error: unknown): void {
  void ready.then(() => captureException(error));
}

export function initBrowserSentry(options: NonNullable<ReturnType<typeof sentryOptions>>): void {
  init({
    ...options,
    defaultIntegrations: false,
    integrations: [
      globalHandlersIntegration(), // errores y promesas rechazadas sin atrapar
      browserApiErrorsIntegration(), // errores dentro de setTimeout y eventos
      linkedErrorsIntegration(), // la cadena de `cause`
      dedupeIntegration(),
      breadcrumbsIntegration(), // filtradas por scrubBreadcrumb
      httpContextIntegration(), // URL y User-Agent, filtrados por scrubEvent
    ],
  });
  markReady();
}
