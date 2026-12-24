import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import {
  FakeAdminAuthRepository,
  SAMPLE_CHALLENGE_ID,
} from "@/test/fakes/fake-admin-auth-repository";
import { FAKE_CAPTCHA_TOKEN, FakeCaptchaProvider } from "@/test/fakes/fake-captcha-provider";
import { mockRouter } from "@/test/next-navigation";
import { renderWithContainer } from "@/test/render";

import { LoginForm } from "./login-form";

function setup(adminAuth = new FakeAdminAuthRepository(), captcha = new FakeCaptchaProvider()) {
  const user = userEvent.setup();
  renderWithContainer(<LoginForm />, { adminAuth, captcha });
  const email = screen.getByLabelText("Correo");
  const password = screen.getByLabelText("Contraseña");
  const submit = () => user.click(screen.getByRole("button", { name: "Entrar" }));
  return { user, email, password, submit, adminAuth, captcha };
}

it("en un dispositivo verificado entra con correo, contraseña y captcha, y va al panel", async () => {
  const { user, email, password, submit, adminAuth } = setup();

  await user.type(email, "sam@example.com");
  await user.type(password, "una clave larga");
  await submit();

  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/admin"));
  expect(adminAuth.logins).toEqual([
    { email: "sam@example.com", password: "una clave larga", captchaToken: FAKE_CAPTCHA_TOKEN },
  ]);
});

it("el primer ingreso del mes en el dispositivo pasa al paso del código", async () => {
  const { user, email, password, submit } = setup(
    new FakeAdminAuthRepository({ codeRequired: true }),
  );

  await user.type(email, "sam@example.com");
  await user.type(password, "una clave larga");
  await submit();

  await waitFor(() =>
    expect(mockRouter.replace).toHaveBeenCalledWith(`/admin/login?desafio=${SAMPLE_CHALLENGE_ID}`),
  );
});

it("valida correo y contraseña antes de enviar", async () => {
  const { user, email, submit, adminAuth } = setup();

  await submit();
  expect(await screen.findByText("Escribe tu correo.")).toBeInTheDocument();
  expect(screen.getByText("Escribe tu contraseña.")).toBeInTheDocument();
  expect(email).toHaveFocus();

  await user.type(email, "sam@");
  await submit();
  expect(await screen.findByText("Revisa el correo: parece incompleto.")).toBeInTheDocument();
  expect(adminAuth.logins).toEqual([]);
});

it("la contraseña se escribe oculta y se puede mostrar", async () => {
  const { user, password } = setup();

  expect(password).toHaveAttribute("type", "password");
  expect(password).toHaveAttribute("autocomplete", "current-password");
  await user.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
  expect(password).toHaveAttribute("type", "text");
});

it("sin token del captcha no envía y lo explica", async () => {
  const { user, email, password, submit, adminAuth } = setup(
    new FakeAdminAuthRepository(),
    new FakeCaptchaProvider("error"),
  );

  await user.type(email, "sam@example.com");
  await user.type(password, "una clave larga");
  await submit();

  expect(
    await screen.findByText("Completa la verificación de seguridad para continuar."),
  ).toBeInTheDocument();
  expect(adminAuth.logins).toEqual([]);
});

it("con credenciales equivocadas lo dice sin distinguir, conserva el correo y monta otro captcha", async () => {
  const captcha = new FakeCaptchaProvider();
  const { user, email, password, submit } = setup(
    new FakeAdminAuthRepository({ loginErrors: [new AppError("INVALID_CREDENTIALS", 401)] }),
    captcha,
  );

  await user.type(email, "sam@example.com");
  await user.type(password, "otra clave larga");
  await submit();

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "El correo o la contraseña no son correctos.",
  );
  expect(email).toHaveValue("sam@example.com");
  expect(password).toHaveFocus();
  expect(captcha.renders).toHaveLength(2);
  expect(mockRouter.replace).not.toHaveBeenCalled();
});

it("ofrece «¿Olvidaste tu contraseña?», que sirve también la primera vez", () => {
  setup();

  expect(screen.getByRole("link", { name: "¿Olvidaste tu contraseña?" })).toHaveAttribute(
    "href",
    "/admin/contrasena",
  );
});

it("un doble toque intenta entrar una sola vez", async () => {
  const { user, email, password, adminAuth } = setup();

  await user.type(email, "sam@example.com");
  await user.type(password, "una clave larga");
  await user.dblClick(screen.getByRole("button", { name: "Entrar" }));

  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalled());
  expect(adminAuth.logins).toHaveLength(1);
});
