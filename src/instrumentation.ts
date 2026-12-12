import type { Instrumentation } from "next";

// Sentry en el servidor de Next (issue #186): solo en el runtime de Node y con DSN. El middleware
// (edge) no lo carga: corre en cada petición y no tiene lógica que pueda fallar sin aviso.
// Los imports son dinámicos para que el SDK no entre en el bundle del edge.
const enabled = () => process.env.NEXT_RUNTIME === "nodejs" && !!process.env.NEXT_PUBLIC_SENTRY_DSN;

export async function register() {
  if (!enabled()) return;
  const { sentryOptions } = await import("@/shared/infrastructure/observability/sentry");
  const options = sentryOptions();
  if (!options) return;
  const { init } = await import("@sentry/nextjs");
  // Sin variables locales de los marcos (también apagadas en dataCollection): podrían traer
  // códigos o tokens.
  init({ ...options, includeLocalVariables: false });
}

/**
 * Errores de render y de route handlers del servidor (Next ≥ 15). Los del middleware no: corre en
 * el runtime edge, donde Sentry no se inicia.
 */
export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!enabled()) return;
  const { captureRequestError } = await import("@sentry/nextjs");
  captureRequestError(...args);
};
