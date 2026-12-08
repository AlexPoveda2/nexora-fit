import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderWithContainer } from "@/test/render";

import { AccessView } from "./access-view";

it("«¿Perdiste tu código?» cambia a recuperar por correo y se puede volver", async () => {
  const user = userEvent.setup();
  renderWithContainer(<AccessView />);
  await user.type(screen.getByLabelText("Código de acceso"), "NXF-ABCD");

  expect(screen.getByRole("heading", { name: "Entra con tu código" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "¿Perdiste tu código?" }));

  const heading = screen.getByRole("heading", { name: "Recupera tu acceso" });
  expect(heading).toHaveFocus();
  expect(screen.getByLabelText("Correo")).toBeInTheDocument();
  expect(screen.getByLabelText("Código de acceso")).not.toBeVisible();

  await user.click(screen.getByRole("button", { name: "Ya tengo mi código" }));
  expect(screen.getByRole("heading", { name: "Entra con tu código" })).toHaveFocus();
  // Volver no borra lo que ya se había escrito.
  expect(screen.getByLabelText("Código de acceso")).toHaveValue("NXF-ABCD");
});

it("al cargar no mueve el foco ni monta el formulario de recuperar", () => {
  renderWithContainer(<AccessView />);

  expect(screen.queryByLabelText("Correo")).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Entra con tu código" })).not.toHaveFocus();
});
