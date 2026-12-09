import { render, screen } from "@testing-library/react";

import { LegalDocument } from "./legal-document";

it("sin texto muestra el aviso «Texto pendiente de Sam»", () => {
  render(<LegalDocument title="Aviso de salud" content={null} />);

  expect(screen.getByRole("heading", { level: 1, name: "Aviso de salud" })).toBeInTheDocument();
  expect(screen.getByRole("note")).toHaveTextContent("Texto pendiente de Sam");
});

it("con el texto definitivo lo muestra y quita el aviso", () => {
  render(<LegalDocument title="Aviso de salud" content={<p>Texto validado.</p>} />);

  expect(screen.getByText("Texto validado.")).toBeInTheDocument();
  expect(screen.queryByRole("note")).not.toBeInTheDocument();
});
