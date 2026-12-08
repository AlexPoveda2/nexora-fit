import { AppError } from "@/shared/domain/errors";
import {
  FakeAdminAuthRepository,
  SAMPLE_CHALLENGE_ID,
} from "@/test/fakes/fake-admin-auth-repository";

import { verifyLink } from "./verify-link";

it("valida el token y devuelve el id del desafío", async () => {
  const repo = new FakeAdminAuthRepository();

  await expect(verifyLink(repo, " tok-123 ")).resolves.toBe(SAMPLE_CHALLENGE_ID);
  expect(repo.links).toEqual(["tok-123"]);
});

it("un token vacío falla como vencido sin llamar a la API", async () => {
  const repo = new FakeAdminAuthRepository();

  await expect(verifyLink(repo, "  ")).rejects.toMatchObject({ code: "INVALID_TOKEN" });
  expect(repo.links).toEqual([]);
});

it("deja pasar los errores de la API", async () => {
  const repo = new FakeAdminAuthRepository({ linkErrors: [new AppError("CODE_NOT_SENT", 503)] });

  await expect(verifyLink(repo, "tok-123")).rejects.toMatchObject({ code: "CODE_NOT_SENT" });
});
