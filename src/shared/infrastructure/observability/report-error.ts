import { AppError } from "@/shared/domain/errors";
import { publicEnv } from "@/shared/infrastructure/public-env";

/**
 * Reporta a Sentry un error que atrapó un límite de errores (issue #186), salvo:
 * - `AppError`: errores de la API o de red, esperados. Su mensaje es el texto de la API (la guía
 *   §15.1 no manda respuestas de la API a Sentry) y el back ya reporta los suyos.
 * - Los que traen `digest`: vienen del servidor, que ya los reportó con onRequestError; en el
 *   navegador solo llega un mensaje genérico.
 * Import diferido, como en instrumentation-client.ts, y espera a que init haya corrido.
 */
export function reportError(error: unknown): void {
  if (!publicEnv.sentryDsn) return;
  if (error instanceof AppError) return;
  if (error instanceof Error && "digest" in error && error.digest) return;
  import("./sentry-browser")
    .then(({ captureWhenReady }) => captureWhenReady(error))
    .catch(() => {});
}
