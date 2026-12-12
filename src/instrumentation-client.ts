// Sentry en el navegador (issue #186): solo con DSN, y diferido para no sumar el SDK al JS de la
// primera carga (la landing en celular, TF-13). Un error antes de que cargue no se reporta.
// El filtrado de datos personales vive en shared/infrastructure/observability/sentry.ts.
import { sentryOptions } from "@/shared/infrastructure/observability/sentry";

const options = sentryOptions();
if (options) {
  import("@/shared/infrastructure/observability/sentry-browser")
    .then(({ initBrowserSentry }) => initBrowserSentry(options))
    .catch(() => {}); // sin red no hay a dónde reportar
}
