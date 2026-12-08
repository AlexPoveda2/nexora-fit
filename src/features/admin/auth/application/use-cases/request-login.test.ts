import { FakeAdminAuthRepository } from "@/test/fakes/fake-admin-auth-repository";

import { requestLogin } from "./request-login";

it("pide el enlace con el correo sin espacios y el token del captcha", async () => {
  const repo = new FakeAdminAuthRepository();

  await requestLogin(repo, { email: "  sam@example.com ", captchaToken: "token-turnstile" });

  expect(repo.logins).toEqual([{ email: "sam@example.com", captchaToken: "token-turnstile" }]);
});
