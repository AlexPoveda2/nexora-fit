import type { AppError as AppErrorClass } from "@/shared/domain/errors";

const captureWhenReady = jest.fn();
jest.mock("./sentry-browser", () => ({ captureWhenReady: (e: unknown) => captureWhenReady(e) }));

// Reimporta con otro DSN. AppError sale del mismo registro aislado: si no, instanceof falla.
function load(dsn: string) {
  let reportError!: (error: unknown) => void;
  let AppError!: typeof AppErrorClass;
  jest.isolateModules(() => {
    jest.doMock("@/shared/infrastructure/public-env", () => ({
      publicEnv: { sentryDsn: dsn, sentryEnvironment: "dev", turnstileSiteKey: "" },
    }));
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- necesario para reimportar
    reportError = require("./report-error").reportError;
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- mismo registro aislado
    AppError = require("@/shared/domain/errors").AppError;
  });
  return { reportError, AppError };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const DSN = "https://llave@o1.ingest.us.sentry.io/2";

beforeEach(() => captureWhenReady.mockClear());

it("reporta un error inesperado cuando hay DSN", async () => {
  const error = new Error("algo truena");
  load(DSN).reportError(error);
  await flush();

  expect(captureWhenReady).toHaveBeenCalledWith(error);
});

it("sin DSN no reporta nada", async () => {
  load("").reportError(new Error("x"));
  await flush();

  expect(captureWhenReady).not.toHaveBeenCalled();
});

it("no reporta los AppError (texto de la API o errores de red esperados)", async () => {
  const { reportError, AppError } = load(DSN);
  reportError(new AppError("CONFLICT", 409, "El correo alumno@x.com ya existe"));
  await flush();

  expect(captureWhenReady).not.toHaveBeenCalled();
});

it("no reporta los que vienen del servidor con digest (ya los reportó onRequestError)", async () => {
  load(DSN).reportError(Object.assign(new Error("An error occurred"), { digest: "123" }));
  await flush();

  expect(captureWhenReady).not.toHaveBeenCalled();
});
