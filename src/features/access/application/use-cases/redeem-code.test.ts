import { AppError } from "@/shared/domain/errors";
import { FakeAccessRepository } from "@/test/fakes/fake-access-repository";

import { InvalidAccessCodeFormatError } from "../../domain/access-code";
import { redeemCode } from "./redeem-code";

it("normaliza el código antes de enviarlo", async () => {
  const repo = new FakeAccessRepository();

  const result = await redeemCode(repo, { rawCode: "nxf 7kq4-p9dm" });

  expect(repo.redeemed).toEqual([{ code: "NXF-7KQ4-P9DM", captchaToken: undefined }]);
  expect(result).toEqual({ studentName: "Laura", replacedOldestDevice: false });
});

it("no gasta un intento si el formato es inválido", async () => {
  const repo = new FakeAccessRepository();

  await expect(redeemCode(repo, { rawCode: "hola" })).rejects.toThrow(InvalidAccessCodeFormatError);
  expect(repo.redeemed).toEqual([]);
});

it("envía el token del captcha cuando la API lo pidió", async () => {
  const repo = new FakeAccessRepository();

  await redeemCode(repo, { rawCode: "7KQ4P9DM", captchaToken: "token-turnstile" });

  expect(repo.redeemed).toEqual([{ code: "NXF-7KQ4-P9DM", captchaToken: "token-turnstile" }]);
});

it("deja pasar los errores de la API (código inexistente, captcha requerido…)", async () => {
  const repo = new FakeAccessRepository({ redeemErrors: [new AppError("INVALID_CODE", 401)] });

  await expect(redeemCode(repo, { rawCode: "NXF-7KQ4-P9DM" })).rejects.toMatchObject({
    code: "INVALID_CODE",
  });
});
