import { AppError } from "@/shared/domain/errors";
import { FakeAccessRepository } from "@/test/fakes/fake-access-repository";

import { recoverAccess } from "./recover-access";

it("pide el acceso con el correo sin espacios y el token del captcha", async () => {
  const repo = new FakeAccessRepository();

  await recoverAccess(repo, { email: "  laura@correo.com ", captchaToken: "token-turnstile" });

  expect(repo.recovered).toEqual([{ email: "laura@correo.com", captchaToken: "token-turnstile" }]);
});

it("deja pasar los errores de la API (captcha inválido, demasiados pedidos)", async () => {
  const repo = new FakeAccessRepository({ recoverErrors: [new AppError("RATE_LIMITED", 429)] });

  await expect(
    recoverAccess(repo, { email: "laura@correo.com", captchaToken: "token-turnstile" }),
  ).rejects.toMatchObject({ code: "RATE_LIMITED" });
});
