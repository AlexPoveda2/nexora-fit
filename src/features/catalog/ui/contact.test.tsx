import { render, screen } from "@testing-library/react";

import { Contact } from "./contact";

it("lleva a Instagram y al chat directo, sin botón rojo", () => {
  render(<Contact directAccess />);

  expect(
    screen.getByRole("heading", { level: 2, name: "Escríbeme y damos el siguiente paso" }),
  ).toBeInTheDocument();
  const instagram = screen.getByRole("link", { name: /@nexorafit en Instagram/ });
  expect(instagram).toHaveAttribute("href", "https://instagram.com/nexorafit");
  expect(instagram).toHaveAttribute("target", "_blank");
  expect(screen.getByRole("link", { name: "Chat directo con Sam" })).toHaveAttribute(
    "href",
    "/acceso-directo",
  );
  for (const link of screen.getAllByRole("link")) {
    expect(link).not.toHaveAttribute("data-variant", "cta");
  }
});

it("sin acceso directo a la venta solo queda Instagram", () => {
  render(<Contact directAccess={false} />);

  expect(screen.getAllByRole("link")).toHaveLength(1);
});
