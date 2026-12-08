import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderWithContainer } from "@/test/render";

import { AccessView } from "./access-view";

it("«¿Perdiste tu código?» cambia a recuperar por correo y se puede volver", async () => {
  const user = userEvent.setup();
  renderWithContainer(<AccessView />);

  expect(screen.getByRole("heading", { name: "Entra con tu código" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "¿Perdiste tu código?" }));

  const heading = screen.getByRole("heading", { name: "Recupera tu acceso" });
  expect(heading).toHaveFocus();
  expect(screen.getByLabelText("Correo")).toBeInTheDocument();
  expect(screen.queryByLabelText("Código de acceso")).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Ya tengo mi código" }));
  expect(screen.getByRole("heading", { name: "Entra con tu código" })).toHaveFocus();
  expect(screen.getByLabelText("Código de acceso")).toBeInTheDocument();
});

it("al cargar no mueve el foco", () => {
  renderWithContainer(<AccessView />);

  expect(screen.getByRole("heading", { name: "Entra con tu código" })).not.toHaveFocus();
});
