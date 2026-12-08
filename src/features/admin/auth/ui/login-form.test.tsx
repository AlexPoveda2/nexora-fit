import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeAdminAuthRepository } from "@/test/fakes/fake-admin-auth-repository";
import { FAKE_CAPTCHA_TOKEN, FakeCaptchaProvider } from "@/test/fakes/fake-captcha-provider";
import { renderWithContainer } from "@/test/render";

import { LOGIN_CONFIRMATION, LoginForm } from "./login-form";

function setup(adminAuth = new FakeAdminAuthRepository(), captcha = new FakeCaptchaProvider()) {
  const user = userEvent.setup();
  renderWithContainer(<LoginForm />, { adminAuth, captcha });
  const email = screen.getByLabelText("Correo");
  const submit = () => user.click(screen.getByRole("button", { name: "Enviarme el enlace" }));
  return { user, email, submit, adminAuth, captcha };
}

it("pide el enlace con el correo y el captcha, y confirma con el mensaje de siempre", async () => {
  const { user, email, submit, adminAuth } = setup();

  await user.type(email, "sam@example.com");
  await submit();

  expect(await screen.findByRole("status")).toHaveTextContent(LOGIN_CONFIRMATION);
  expect(adminAuth.logins).toEqual([
    { email: "sam@example.com", captchaToken: FAKE_CAPTCHA_TOKEN },
  ]);
});

it("valida el correo antes de enviar y lleva el foco al campo", async () => {
  const { user, email, submit, adminAuth } = setup();

  await submit();
  expect(await screen.findByRole("alert")).toHaveTextContent("Escribe tu correo.");
  expect(email).toHaveFocus();

  await user.type(email, "sam@");
  await submit();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Revisa el correo: parece incompleto.",
  );
  expect(adminAuth.logins).toEqual([]);
});

it("sin token del captcha no envía y lo explica", async () => {
  const { user, email, submit, adminAuth } = setup(
    new FakeAdminAuthRepository(),
    new FakeCaptchaProvider("error"),
  );

  await user.type(email, "sam@example.com");
  await submit();

  expect(
    await screen.findByText("Completa la verificación de seguridad para continuar."),
  ).toBeInTheDocument();
  expect(adminAuth.logins).toEqual([]);
});

it("si la API lo rechaza, muestra el motivo, conserva el correo y monta otro captcha", async () => {
  const captcha = new FakeCaptchaProvider();
  const { user, email, submit } = setup(
    new FakeAdminAuthRepository({ loginErrors: [new AppError("RATE_LIMITED", 429)] }),
    captcha,
  );

  await user.type(email, "sam@example.com");
  await submit();

  expect(await screen.findByRole("alert")).toHaveTextContent("Demasiados intentos.");
  expect(email).toHaveValue("sam@example.com");
  expect(captcha.renders).toHaveLength(2);
});

it("un doble toque pide un solo enlace", async () => {
  const { user, email, adminAuth } = setup();

  await user.type(email, "sam@example.com");
  await user.dblClick(screen.getByRole("button", { name: "Enviarme el enlace" }));

  await screen.findByRole("status");
  expect(adminAuth.logins).toHaveLength(1);
});
