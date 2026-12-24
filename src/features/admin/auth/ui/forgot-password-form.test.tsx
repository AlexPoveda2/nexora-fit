import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeAdminAuthRepository } from "@/test/fakes/fake-admin-auth-repository";
import { FAKE_CAPTCHA_TOKEN, FakeCaptchaProvider } from "@/test/fakes/fake-captcha-provider";
import { renderWithContainer } from "@/test/render";

import { ForgotPasswordForm, PASSWORD_LINK_CONFIRMATION } from "./forgot-password-form";

function setup(adminAuth = new FakeAdminAuthRepository(), captcha = new FakeCaptchaProvider()) {
  const user = userEvent.setup();
  renderWithContainer(<ForgotPasswordForm />, { adminAuth, captcha });
  const email = screen.getByLabelText("Correo");
  const submit = () => user.click(screen.getByRole("button", { name: "Enviarme el enlace" }));
  return { user, email, submit, adminAuth, captcha };
}

it("pide el enlace con el correo y el captcha, y confirma con el mensaje de siempre", async () => {
  const { user, email, submit, adminAuth } = setup();

  await user.type(email, "sam@example.com");
  await submit();

  expect(await screen.findByRole("status")).toHaveTextContent(PASSWORD_LINK_CONFIRMATION);
  expect(adminAuth.passwordLinks).toEqual([
    { email: "sam@example.com", captchaToken: FAKE_CAPTCHA_TOKEN },
  ]);
});

it("valida el correo antes de enviar", async () => {
  const { submit, adminAuth } = setup();

  await submit();

  expect(await screen.findByRole("alert")).toHaveTextContent("Escribe tu correo.");
  expect(adminAuth.passwordLinks).toEqual([]);
});

it("si la API lo rechaza, muestra el motivo y monta otro captcha", async () => {
  const captcha = new FakeCaptchaProvider();
  const { user, email, submit } = setup(
    new FakeAdminAuthRepository({ passwordLinkErrors: [new AppError("RATE_LIMITED", 429)] }),
    captcha,
  );

  await user.type(email, "sam@example.com");
  await submit();

  expect(await screen.findByRole("alert")).toHaveTextContent("Demasiados intentos.");
  expect(captcha.renders).toHaveLength(2);
});
