import {
  FakeAdminAuthRepository,
  SAMPLE_CHALLENGE_ID,
} from "@/test/fakes/fake-admin-auth-repository";

import { login } from "./login";

it("entra con el correo sin espacios y la contraseña tal cual", async () => {
  const repo = new FakeAdminAuthRepository();

  await expect(
    login(repo, {
      email: "  sam@example.com ",
      password: " clave con espacios ",
      captchaToken: "t",
    }),
  ).resolves.toEqual({ status: "signed_in" });

  expect(repo.logins).toEqual([
    { email: "sam@example.com", password: " clave con espacios ", captchaToken: "t" },
  ]);
});

it("devuelve el id del desafío cuando falta el código del mes", async () => {
  const repo = new FakeAdminAuthRepository({ codeRequired: true });

  await expect(
    login(repo, { email: "sam@example.com", password: "una clave larga", captchaToken: "t" }),
  ).resolves.toEqual({ status: "code_required", challengeId: SAMPLE_CHALLENGE_ID });
});
