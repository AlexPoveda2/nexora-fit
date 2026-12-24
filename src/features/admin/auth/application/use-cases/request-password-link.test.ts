import { FakeAdminAuthRepository } from "@/test/fakes/fake-admin-auth-repository";

import { requestPasswordLink } from "./request-password-link";

it("pide el enlace con el correo sin espacios y el token del captcha", async () => {
  const repo = new FakeAdminAuthRepository();

  await requestPasswordLink(repo, { email: "  sam@example.com ", captchaToken: "token-turnstile" });

  expect(repo.passwordLinks).toEqual([
    { email: "sam@example.com", captchaToken: "token-turnstile" },
  ]);
});
