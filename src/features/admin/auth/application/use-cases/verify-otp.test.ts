import { FakeAdminAuthRepository } from "@/test/fakes/fake-admin-auth-repository";

import { InvalidOtpFormatError } from "../../domain/otp-code";
import { verifyOtp } from "./verify-otp";

it("normaliza el código antes de enviarlo", async () => {
  const repo = new FakeAdminAuthRepository();

  await verifyOtp(repo, { challengeId: "desafio-1", rawCode: "123 456" });

  expect(repo.otps).toEqual([{ challengeId: "desafio-1", code: "123456" }]);
});

it("no gasta un intento si el formato es inválido", async () => {
  const repo = new FakeAdminAuthRepository();

  await expect(verifyOtp(repo, { challengeId: "desafio-1", rawCode: "12345" })).rejects.toThrow(
    InvalidOtpFormatError,
  );
  expect(repo.otps).toEqual([]);
});
