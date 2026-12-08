import { AppError } from "@/shared/domain/errors";

import { createQueryClient } from "./providers";

const sessionEnded = () => new AppError("UNAUTHENTICATED", 401);

async function failQuery(client: ReturnType<typeof createQueryClient>, error: Error) {
  await client
    .fetchQuery({
      queryKey: ["probe", Math.random()],
      queryFn: () => Promise.reject(error),
    })
    .catch(() => undefined);
}

async function failMutation(client: ReturnType<typeof createQueryClient>, error: Error) {
  await client
    .getMutationCache()
    .build(client, { mutationFn: () => Promise.reject(error) })
    .execute(undefined)
    .catch(() => undefined);
}

it("un 401 UNAUTHENTICATED en una query limpia la caché y va al login", async () => {
  const onSessionEnded = jest.fn(() => true);
  const client = createQueryClient(onSessionEnded);
  client.setQueryData(["me"], { name: "Laura" });

  await failQuery(client, sessionEnded());

  expect(client.getQueryData(["me"])).toBeUndefined();
  expect(onSessionEnded).toHaveBeenCalledTimes(1);
});

it("también en una mutación (p. ej. cerrar otros dispositivos con la sesión ya vencida)", async () => {
  const onSessionEnded = jest.fn(() => true);
  const client = createQueryClient(onSessionEnded);
  client.setQueryData(["overview"], { plans: [] });

  await failMutation(client, sessionEnded());

  expect(client.getQueryData(["overview"])).toBeUndefined();
  expect(onSessionEnded).toHaveBeenCalledTimes(1);
});

it("con varias consultas en 401 a la vez, va al login una sola vez", async () => {
  const onSessionEnded = jest.fn(() => true);
  const client = createQueryClient(onSessionEnded);

  await Promise.all([failQuery(client, sessionEnded()), failQuery(client, sessionEnded())]);

  expect(onSessionEnded).toHaveBeenCalledTimes(1);
});

it("si no navegó (ya estaba en el login), el siguiente 401 vuelve a reaccionar", async () => {
  const onSessionEnded = jest.fn(() => false);
  const client = createQueryClient(onSessionEnded);

  await failQuery(client, sessionEnded());
  await failQuery(client, sessionEnded());

  expect(onSessionEnded).toHaveBeenCalledTimes(2);
});

it("no reacciona a los 401 de un intento de entrar ni a otros errores", async () => {
  const onSessionEnded = jest.fn(() => true);
  const client = createQueryClient(onSessionEnded);
  client.setQueryData(["me"], { name: "Laura" });

  await failMutation(client, new AppError("INVALID_CODE", 401));
  await failMutation(client, new AppError("INVALID_TOKEN", 401));
  await failQuery(client, new AppError("NO_ACCESS", 403));

  expect(onSessionEnded).not.toHaveBeenCalled();
  expect(client.getQueryData(["me"])).toEqual({ name: "Laura" });
});

it("las queries no reintentan un 4xx y las mutaciones nunca reintentan", () => {
  const client = createQueryClient(jest.fn(() => true));
  const { queries, mutations } = client.getDefaultOptions();
  const retry = queries?.retry as (count: number, error: unknown) => boolean;

  expect(retry(0, new AppError("NOT_FOUND", 404))).toBe(false);
  expect(retry(0, new AppError("NETWORK_ERROR", 0))).toBe(true);
  expect(retry(1, new AppError("NETWORK_ERROR", 0))).toBe(false);
  expect(mutations?.retry).toBe(0);
});
