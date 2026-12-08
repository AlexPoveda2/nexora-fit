import { AppError } from "@/shared/domain/errors";
import { FakeAccessRepository } from "@/test/fakes/fake-access-repository";

import { redeemMagicLink } from "./redeem-magic-link";

it("entra con el token del enlace", async () => {
  const repo = new FakeAccessRepository();

  const result = await redeemMagicLink(repo, " token-del-correo ");

  expect(repo.magicLinks).toEqual(["token-del-correo"]);
  expect(result).toEqual({ studentName: "Laura", replacedOldestDevice: false });
});

it("un token vacío falla como vencido sin llamar a la API", async () => {
  const repo = new FakeAccessRepository();

  await expect(redeemMagicLink(repo, "  ")).rejects.toMatchObject({ code: "INVALID_TOKEN" });
  expect(repo.magicLinks).toEqual([]);
});

it("deja pasar el error de un enlace vencido o usado", async () => {
  const repo = new FakeAccessRepository({ magicLinkErrors: [new AppError("INVALID_TOKEN", 401)] });

  await expect(redeemMagicLink(repo, "usado")).rejects.toMatchObject({ code: "INVALID_TOKEN" });
});
