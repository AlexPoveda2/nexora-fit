import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeAdminAuthRepository } from "@/test/fakes/fake-admin-auth-repository";
import { mockRouter } from "@/test/next-navigation";
import { renderWithContainer } from "@/test/render";

import { OTP_MAYBE_USED, OTP_REJECTED, OtpForm } from "./otp-form";

function setup(adminAuth = new FakeAdminAuthRepository()) {
  const user = userEvent.setup();
  renderWithContainer(<OtpForm challengeId="desafio-1" />, { adminAuth });
  const input = screen.getByLabelText("Código");
  const submit = () => user.click(screen.getByRole("button", { name: "Entrar al panel" }));
  return { user, input, submit, adminAuth };
}

it("el campo pide números, sugiere el código del correo y tiene el foco", async () => {
  const { input } = setup();

  expect(input).toHaveAttribute("inputmode", "numeric");
  expect(input).toHaveAttribute("autocomplete", "one-time-code");
  await waitFor(() => expect(input).toHaveFocus());
});

it("entra con el código normalizado y va al panel sin dejar el enlace en el historial", async () => {
  const { user, input, submit, adminAuth } = setup();

  await user.type(input, "123 456");
  await submit();

  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/admin"));
  expect(adminAuth.otps).toEqual([{ challengeId: "desafio-1", code: "123456" }]);
  expect(screen.getByRole("button", { name: "Entrando…" })).toBeDisabled();
});

it("no gasta un intento con un código incompleto", async () => {
  const { user, input, submit, adminAuth } = setup();

  await user.type(input, "12345");
  await submit();

  expect(await screen.findByRole("alert")).toHaveTextContent("El código tiene 6 dígitos.");
  expect(adminAuth.otps).toEqual([]);
});

it("si la API rechaza el código, lo explica bajo el campo y ofrece pedir otro enlace", async () => {
  const { user, input, submit } = setup(
    new FakeAdminAuthRepository({ otpErrors: [new AppError("INVALID_CODE", 401)] }),
  );

  await user.type(input, "123456");
  await submit();

  expect(await screen.findByRole("alert")).toHaveTextContent(OTP_REJECTED);
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(input).toHaveFocus();
  expect(screen.getByRole("link", { name: "Pedir otro enlace" })).toHaveAttribute(
    "href",
    "/admin/login",
  );
  expect(mockRouter.replace).not.toHaveBeenCalled();

  // Al corregirlo, el error de la API se va.
  await user.clear(input);
  await user.type(input, "6");
  expect(screen.queryByText(OTP_REJECTED)).not.toBeInTheDocument();
});

it("otros errores van al pie del formulario", async () => {
  const { user, input, submit } = setup(
    new FakeAdminAuthRepository({ otpErrors: [new AppError("NETWORK_ERROR", 0)] }),
  );

  await user.type(input, "123456");
  await submit();

  expect(await screen.findByRole("alert")).toHaveTextContent("Revisa tu conexión");
  expect(input).not.toHaveAttribute("aria-invalid");
});

it("si un intento se quedó sin respuesta y el siguiente es rechazado, explica que pudo usarse", async () => {
  const { user, input, submit } = setup(
    new FakeAdminAuthRepository({
      otpErrors: [new AppError("NETWORK_ERROR", 0), new AppError("INVALID_CODE", 401)],
    }),
  );

  await user.type(input, "123456");
  await submit();
  await screen.findByText(/Revisa tu conexión/);
  await submit();

  expect(await screen.findByText(OTP_MAYBE_USED)).toBeInTheDocument();
});
