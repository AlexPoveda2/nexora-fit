import { render, screen, within } from "@testing-library/react";

import { DirectAccessSteps } from "./direct-access-steps";

function stepTitles() {
  return within(screen.getByRole("list"))
    .getAllByRole("listitem")
    .map((step) => within(step).getByRole("heading", { level: 3 }).textContent);
}

it("muestra los 3 pasos: pagar, el cuestionario y escribirle a Sam", () => {
  render(<DirectAccessSteps accessDays={30} />);

  expect(stepTitles()).toEqual(["Paga en línea", "Cuéntame de ti", "Escríbeme por WhatsApp"]);
  expect(screen.getByText(/Tienes 30 días de chat conmigo\./)).toBeInTheDocument();
});

it("sin los días de la API no inventa la duración", () => {
  render(<DirectAccessSteps accessDays={null} />);

  expect(stepTitles()).toHaveLength(3);
  expect(screen.queryByText(/días de chat/)).not.toBeInTheDocument();
});
