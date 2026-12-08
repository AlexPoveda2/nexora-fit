import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeAccessRepository } from "@/test/fakes/fake-access-repository";
import { FAKE_CAPTCHA_TOKEN, FakeCaptchaProvider } from "@/test/fakes/fake-captcha-provider";
import { renderWithContainer } from "@/test/render";

import { RecoverForm } from "./recover-form";

const CONFIRMATION = "Si el correo tiene compras, te llegará un mensaje en unos minutos.";

function setup(access = new FakeAccessRepository(), captcha = new FakeCaptchaProvider()) {
  const user = userEvent.setup();
  renderWithContainer(<RecoverForm />, { access, captcha });
  const email = screen.getByLabelText("Correo");
  const submit = () => user.click(screen.getByRole("button", { name: "Enviarme el código" }));
  return { user, email, submit, access, captcha };
}

it("pide el acceso con el correo y el captcha, y confirma con el mensaje de siempre", async () => {
  const { user, email, submit, access } = setup();

  await user.type(email, "laura@correo.com");
  await submit();

  expect(await screen.findByRole("status")).toHaveTextContent(CONFIRMATION);
  expect(access.recovered).toEqual([
    { email: "laura@correo.com", captchaToken: FAKE_CAPTCHA_TOKEN },
  ]);
  expect(screen.queryByLabelText("Correo")).not.toBeInTheDocument();
});

it("valida el correo antes de enviar", async () => {
  const { user, email, submit, access } = setup();

  await submit();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Escribe el correo con el que compraste.",
  );
  expect(email).toHaveFocus();

  await user.type(email, "laura@");
  await submit();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Revisa el correo: parece incompleto.",
  );
  expect(access.recovered).toEqual([]);
});

it("sin token del captcha no envía", async () => {
  const { user, email, submit, access } = setup(
    new FakeAccessRepository(),
    new FakeCaptchaProvider("error"),
  );

  await user.type(email, "laura@correo.com");
  await submit();

  expect(
    await screen.findByText("Completa la verificación de seguridad para continuar."),
  ).toBeInTheDocument();
  expect(access.recovered).toEqual([]);
});

it("con un error de la API lo dice, conserva el correo y monta un captcha nuevo", async () => {
  const access = new FakeAccessRepository({ recoverErrors: [new AppError("RATE_LIMITED", 429)] });
  const captcha = new FakeCaptchaProvider();
  const { user, email, submit } = setup(access, captcha);

  await user.type(email, "laura@correo.com");
  await submit();

  expect(
    await screen.findByText("Demasiados intentos. Espera unos minutos e inténtalo de nuevo."),
  ).toBeInTheDocument();
  expect(email).toHaveValue("laura@correo.com");
  expect(captcha.renders).toHaveLength(2);

  await submit();
  expect(await screen.findByRole("status")).toHaveTextContent(CONFIRMATION);
});

it("un doble toque envía un solo pedido", async () => {
  const { user, email, access } = setup();

  await user.type(email, "laura@correo.com");
  await user.dblClick(screen.getByRole("button", { name: "Enviarme el código" }));

  await screen.findByRole("status");
  expect(access.recovered).toHaveLength(1);
});

it("un doble toque que termina en error no pide el captcha de nuevo", async () => {
  const access = new FakeAccessRepository({ recoverErrors: [new AppError("RATE_LIMITED", 429)] });
  const { user, email } = setup(access);

  await user.type(email, "laura@correo.com");
  await user.dblClick(screen.getByRole("button", { name: "Enviarme el código" }));

  expect(
    await screen.findByText("Demasiados intentos. Espera unos minutos e inténtalo de nuevo."),
  ).toBeInTheDocument();
  expect(
    screen.queryByText("Completa la verificación de seguridad para continuar."),
  ).not.toBeInTheDocument();
  expect(access.recovered).toHaveLength(1);
});

it("si la API rechaza el correo, marca el campo", async () => {
  const access = new FakeAccessRepository({
    recoverErrors: [new AppError("VALIDATION_ERROR", 422)],
  });
  const { user, email, submit } = setup(access);

  await user.type(email, "laura@correo.com");
  await submit();

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Revisa el correo: parece incompleto.",
  );
  expect(email).toHaveAttribute("aria-invalid", "true");
  expect(email).toHaveFocus();
  expect(screen.queryByText("Revisa los campos marcados.")).not.toBeInTheDocument();
});

it("el error de la API se va al corregir el correo y el botón lo anuncia mientras está", async () => {
  const access = new FakeAccessRepository({ recoverErrors: [new AppError("RATE_LIMITED", 429)] });
  const { user, email, submit } = setup(access);

  await user.type(email, "laura@correo.com");
  await submit();
  const message = "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.";
  await screen.findByText(message);
  expect(screen.getByRole("button", { name: "Enviarme el código" })).toHaveAccessibleDescription(
    message,
  );

  await user.type(email, "x");
  expect(screen.queryByText(message)).not.toBeInTheDocument();
});
