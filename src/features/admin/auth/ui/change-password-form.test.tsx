import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeAdminAuthRepository } from "@/test/fakes/fake-admin-auth-repository";
import { renderWithContainer } from "@/test/render";

import { ChangePasswordForm, PASSWORD_CHANGED } from "./change-password-form";

function setup(adminAuth = new FakeAdminAuthRepository()) {
  const user = userEvent.setup();
  renderWithContainer(<ChangePasswordForm />, { adminAuth });
  const fill = async (current: string, next: string, confirm = next) => {
    await user.type(screen.getByLabelText("Contraseña actual"), current);
    await user.type(screen.getByLabelText("Contraseña nueva"), next);
    await user.type(screen.getByLabelText("Repite la contraseña nueva"), confirm);
    await user.click(screen.getByRole("button", { name: "Cambiar contraseña" }));
  };
  return { user, fill, adminAuth };
}

it("cambia la contraseña, confirma y vacía el formulario", async () => {
  const { fill, adminAuth } = setup();

  await fill("la clave vieja", "una clave nueva");

  expect(await screen.findByRole("status")).toHaveTextContent(PASSWORD_CHANGED);
  expect(adminAuth.changes).toEqual([
    { currentPassword: "la clave vieja", newPassword: "una clave nueva" },
  ]);
  expect(screen.getByLabelText("Contraseña actual")).toHaveValue("");
});

it("con la actual equivocada lo dice bajo ese campo y le da el foco", async () => {
  const { fill } = setup(
    new FakeAdminAuthRepository({ changeErrors: [new AppError("WRONG_PASSWORD", 422)] }),
  );

  await fill("no es la actual", "una clave nueva");

  const current = screen.getByLabelText("Contraseña actual");
  expect(await screen.findByText("La contraseña actual no es correcta.")).toBeInTheDocument();
  await waitFor(() => expect(current).toHaveFocus());
  expect(current).toHaveAttribute("aria-invalid", "true");
});

it("no envía una nueva corta ni una confirmación distinta", async () => {
  const { fill, adminAuth } = setup();

  await fill("la clave vieja", "corta", "otra");

  expect(
    await screen.findByText("La contraseña debe tener entre 12 y 128 caracteres."),
  ).toBeInTheDocument();
  expect(adminAuth.changes).toEqual([]);
});
