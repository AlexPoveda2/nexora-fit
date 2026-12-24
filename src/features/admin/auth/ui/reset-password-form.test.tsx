import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeAdminAuthRepository } from "@/test/fakes/fake-admin-auth-repository";
import { mockRouter } from "@/test/next-navigation";
import { renderWithContainer } from "@/test/render";

import { PASSWORDS_DIFFER } from "./new-password-schema";
import { ResetPasswordForm } from "./reset-password-form";

function setup(adminAuth = new FakeAdminAuthRepository()) {
  const user = userEvent.setup();
  const onLinkRejected = jest.fn();
  renderWithContainer(<ResetPasswordForm token="tok-123" onLinkRejected={onLinkRejected} />, {
    adminAuth,
  });
  const fill = async (password: string, confirm = password) => {
    await user.type(screen.getByLabelText("Contraseña nueva"), password);
    await user.type(screen.getByLabelText("Repite la contraseña"), confirm);
    await user.click(screen.getByRole("button", { name: "Guardar y entrar" }));
  };
  return { user, fill, adminAuth, onLinkRejected };
}

it("guarda la contraseña con el token y entra al panel", async () => {
  const { fill, adminAuth } = setup();

  await waitFor(() => expect(screen.getByLabelText("Contraseña nueva")).toHaveFocus());
  await fill("una clave larga");

  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/admin"));
  expect(adminAuth.resets).toEqual([{ token: "tok-123", password: "una clave larga" }]);
});

it("pide de 12 a 128 caracteres y que las dos coincidan, sin gastar el enlace", async () => {
  const { fill, adminAuth } = setup();

  await fill("corta", "otra");

  expect(
    await screen.findByText("La contraseña debe tener entre 12 y 128 caracteres."),
  ).toBeInTheDocument();
  expect(screen.getByText(PASSWORDS_DIFFER)).toBeInTheDocument();
  expect(adminAuth.resets).toEqual([]);
});

it("si el enlace ya no sirve, lo avisa para pedir otro", async () => {
  const { fill, onLinkRejected } = setup(
    new FakeAdminAuthRepository({ resetErrors: [new AppError("INVALID_TOKEN", 401)] }),
  );

  await fill("una clave larga");

  await waitFor(() => expect(onLinkRejected).toHaveBeenCalled());
  expect(mockRouter.replace).not.toHaveBeenCalled();
});
