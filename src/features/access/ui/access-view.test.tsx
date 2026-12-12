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

it("«¿Dónde está mi código?» muestra cómo se ve el correo que lo trae", async () => {
  const user = userEvent.setup();
  renderWithContainer(<AccessView />);

  expect(screen.getByText("Tu acceso a Nexora Fit")).not.toBeVisible();
  await user.click(screen.getByText("¿Dónde está mi código?"));

  expect(screen.getByText("Tu acceso a Nexora Fit")).toBeVisible();
  expect(screen.getByText("NXF-XXXX-XXXX")).toBeVisible();
  expect(screen.getByText(/Copia el código y pégalo aquí/)).toBeVisible();
  expect(screen.getByText(/Recupera tu acceso a Nexora Fit/)).toBeVisible();
  expect(screen.getByText(/revisa Spam o Promociones/)).toBeVisible();
});

it("la ayuda del código no aparece al recuperar por correo", async () => {
  const user = userEvent.setup();
  renderWithContainer(<AccessView />);

  await user.click(screen.getByRole("button", { name: "¿Perdiste tu código?" }));

  expect(screen.getByText("¿Dónde está mi código?")).not.toBeVisible();
});

it("el panel de marca acompaña sin competir con el título de la página", () => {
  renderWithContainer(<AccessView />);

  expect(screen.getByText("Tu plan te espera")).toBeInTheDocument();
  expect(screen.getByText("Tus rutinas día a día")).toBeInTheDocument();
  // Un solo h1: el del formulario.
  expect(screen.getAllByRole("heading", { level: 1 })).toEqual([
    screen.getByRole("heading", { name: "Entra con tu código" }),
  ]);
});

it("la foto del panel, que es el LCP, no carga en diferido y pide prioridad alta (#196)", () => {
  const { container } = renderWithContainer(<AccessView />);

  const photo = container.querySelector("img");
  expect(photo).not.toHaveAttribute("loading", "lazy");
  expect(photo).toHaveAttribute("fetchpriority", "high");
});
