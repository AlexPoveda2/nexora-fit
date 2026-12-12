import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

import { AppError } from "@/shared/domain/errors";
import { FakeAccessRepository } from "@/test/fakes/fake-access-repository";
import { FAKE_CAPTCHA_TOKEN, FakeCaptchaProvider } from "@/test/fakes/fake-captcha-provider";
import { mockRouter } from "@/test/next-navigation";
import { renderWithContainer } from "@/test/render";

import { RedeemForm } from "./redeem-form";

afterEach(() => jest.restoreAllMocks());

function setup(access = new FakeAccessRepository(), captcha = new FakeCaptchaProvider()) {
  const user = userEvent.setup();
  renderWithContainer(<RedeemForm />, { access, captcha });
  const input = screen.getByLabelText("Código de acceso");
  const submit = () => user.click(screen.getByRole("button", { name: "Entrar" }));
  return { user, input, submit, access, captcha };
}

it("entra con el código escrito como sea y lleva a Mis planes", async () => {
  const { user, input, submit, access } = setup();

  await user.type(input, "nxf 7kq4-p9dm");
  await submit();

  expect(access.redeemed).toEqual([{ code: "NXF-7KQ4-P9DM", captchaToken: undefined }]);
  expect(mockRouter.push).toHaveBeenCalledWith("/mis-planes");
  expect(screen.getByRole("button", { name: "Entrando…" })).toBeDisabled();
});

it("sin código no llama a la API", async () => {
  const { submit, access } = setup();

  await submit();

  expect(await screen.findByRole("alert")).toHaveTextContent("Escribe tu código de acceso.");
  expect(access.redeemed).toEqual([]);
});

it("con un formato imposible avisa en el campo sin gastar un intento", async () => {
  const { user, input, submit, access } = setup();

  await user.type(input, "NXF-0000");
  await submit();

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "El código tiene la forma NXF-XXXX-XXXX. Revisa que esté completo y bien escrito.",
  );
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(input).toHaveFocus();
  expect(access.redeemed).toEqual([]);
});

it("con la referencia de la orden dice dónde está el código, sin gastar un intento", async () => {
  const { user, input, submit, access } = setup();

  await user.type(input, "NXF-8F3K2M");
  await submit();

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Esa es la referencia de tu orden, no tu código. El código tiene la forma NXF-XXXX-XXXX y está en el correo «Tu acceso a Nexora Fit».",
  );
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(input).toHaveFocus();
  expect(access.redeemed).toEqual([]);

  // Al escribir el código de verdad el aviso se va y entra.
  await user.clear(input);
  await user.type(input, "NXF-7KQ4-P9DM");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  await submit();
  expect(access.redeemed).toEqual([{ code: "NXF-7KQ4-P9DM", captchaToken: undefined }]);
});

it("si el código no existe lo dice en el campo, y el aviso se va al corregirlo", async () => {
  const access = new FakeAccessRepository({ redeemErrors: [new AppError("INVALID_CODE", 401)] });
  const { user, input, submit } = setup(access);

  await user.type(input, "NXF-7KQ4-P9DM");
  await submit();

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Ese código no existe. Revisa que esté bien escrito.",
  );
  expect(input).toHaveValue("NXF-7KQ4-P9DM"); // un error no borra lo escrito
  expect(input).toHaveFocus();

  await user.type(input, "{backspace}N");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("muestra el captcha solo cuando la API lo pide y lo manda en el siguiente intento", async () => {
  const access = new FakeAccessRepository({
    redeemErrors: [
      new AppError("INVALID_CODE", 401),
      new AppError("CAPTCHA_REQUIRED", 403),
      new AppError("INVALID_CODE", 401),
    ],
  });
  const captcha = new FakeCaptchaProvider();
  const { user, input, submit } = setup(access, captcha);

  await user.type(input, "NXF-7KQ4-P9DM");
  await submit();
  await screen.findByText("Ese código no existe. Revisa que esté bien escrito.");
  expect(captcha.renders).toHaveLength(0);

  await submit();
  expect(await screen.findByText("Confirma que no eres un robot para seguir.")).toBeInTheDocument();
  expect(captcha.renders).toHaveLength(1);
  // CAPTCHA_REQUIRED se explica junto al captcha, no como error.
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();

  await submit();
  await screen.findByText("Ese código no existe. Revisa que esté bien escrito.");
  expect(access.redeemed.map((attempt) => attempt.captchaToken)).toEqual([
    undefined,
    undefined,
    FAKE_CAPTCHA_TOKEN,
  ]);
  // El token ya se usó: se monta un captcha nuevo para el siguiente intento.
  expect(captcha.renders).toHaveLength(2);
});

it("si el captcha no carga, igual deja intentar: la API acepta un código correcto sin él", async () => {
  const access = new FakeAccessRepository({
    redeemErrors: [new AppError("CAPTCHA_REQUIRED", 403)],
  });
  const { user, input, submit } = setup(access, new FakeCaptchaProvider("error"));

  await user.type(input, "NXF-7KQ4-P9DM");
  await submit();
  await screen.findByText("Confirma que no eres un robot para seguir.");
  await submit();

  expect(access.redeemed).toHaveLength(2);
  expect(access.redeemed[1]?.captchaToken).toBeUndefined();
  expect(mockRouter.push).toHaveBeenCalledWith("/mis-planes");
});

it("un error de formato con el captcha pedido no gasta el token resuelto", async () => {
  const access = new FakeAccessRepository({
    redeemErrors: [new AppError("CAPTCHA_REQUIRED", 403)],
  });
  const captcha = new FakeCaptchaProvider();
  const { user, input, submit } = setup(access, captcha);

  await user.type(input, "NXF-7KQ4-P9DM");
  await submit();
  await screen.findByText("Confirma que no eres un robot para seguir.");
  await user.type(input, "X"); // le sobra un carácter
  await submit();

  expect(await screen.findByRole("alert")).toHaveTextContent("El código tiene la forma");
  expect(access.redeemed).toHaveLength(1);
  expect(captcha.renders).toHaveLength(1);

  await user.type(input, "{backspace}");
  await submit();
  expect(access.redeemed[1]?.captchaToken).toBe(FAKE_CAPTCHA_TOKEN);
});

it("un doble toque envía un solo intento", async () => {
  const { user, input, access } = setup();

  await user.type(input, "NXF-7KQ4-P9DM");
  await user.dblClick(screen.getByRole("button", { name: "Entrar" }));

  expect(access.redeemed).toHaveLength(1);
});

it("con demasiados intentos lo dice al pie del formulario", async () => {
  const access = new FakeAccessRepository({ redeemErrors: [new AppError("RATE_LIMITED", 429)] });
  const { user, input, submit } = setup(access);

  await user.type(input, "NXF-7KQ4-P9DM");
  await submit();

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
  );
  expect(input).not.toHaveAttribute("aria-invalid");
});

it("avisa si al entrar se cerró la sesión del dispositivo más antiguo", async () => {
  const info = jest.spyOn(toast, "info");
  const access = new FakeAccessRepository({
    redeemResult: { studentName: "Laura", replacedOldestDevice: true },
  });
  const { user, input, submit } = setup(access);

  await user.type(input, "NXF-7KQ4-P9DM");
  await submit();

  expect(info).toHaveBeenCalledWith(
    "Cerramos tu sesión en el dispositivo más antiguo: tu código funciona en máximo 3.",
  );
  expect(mockRouter.push).toHaveBeenCalledWith("/mis-planes");
});

it("sin dispositivos cerrados no avisa nada", async () => {
  const info = jest.spyOn(toast, "info");
  const { user, input, submit } = setup();

  await user.type(input, "NXF-7KQ4-P9DM");
  await submit();

  expect(mockRouter.push).toHaveBeenCalled();
  expect(info).not.toHaveBeenCalled();
});

it("el código no se guarda en el almacenamiento del navegador", async () => {
  const { user, input, submit } = setup();

  await user.type(input, "NXF-7KQ4-P9DM");
  await submit();

  expect(localStorage.length).toBe(0);
  expect(sessionStorage.length).toBe(0);
});

it("tras un intento vacío, el aviso se va al escribir (no al tocar «Entrar»)", async () => {
  const { user, input, submit } = setup();

  await submit();
  await screen.findByText("Escribe tu código de acceso.");
  await user.type(input, "N");

  expect(screen.queryByText("Escribe tu código de acceso.")).not.toBeInTheDocument();
});
