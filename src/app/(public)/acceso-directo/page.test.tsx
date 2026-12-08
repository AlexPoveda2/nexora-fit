import { render, screen } from "@testing-library/react";
import { notFound } from "next/navigation";

import { FakeCatalogRepository, sampleCatalog } from "@/test/fakes/fake-catalog-repository";

import DirectAccessPage from "./page";

let catalog = new FakeCatalogRepository();
jest.mock("@/core/server-container", () => ({
  getServerContainer: () => ({ catalog }),
}));

// Simula el build sin API: readOrSkipDuringBuild devuelve null.
let mockBuildWithoutApi = false;
jest.mock("@/core/build-phase", () => ({
  readOrSkipDuringBuild: <T,>(read: () => Promise<T>) =>
    mockBuildWithoutApi ? Promise.resolve(null) : read(),
}));

beforeEach(() => {
  catalog = new FakeCatalogRepository();
  mockBuildWithoutApi = false;
  jest.mocked(notFound).mockClear();
});

it("explica el acceso directo, cómo funciona y el descuento, y cierra con la compra", async () => {
  render(await DirectAccessPage());

  expect(screen.getByRole("heading", { level: 1, name: "Acceso directo" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 2, name: "Cómo funciona" })).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { level: 2, name: "Tu plan personalizado" }),
  ).toBeInTheDocument();
  const buy = screen.getAllByRole("link", { name: "Comprar acceso directo" });
  expect(buy).toHaveLength(2);
  buy.forEach((link) => expect(link).toHaveAttribute("href", "/checkout/acceso-directo"));
});

it("sin acceso directo a la venta responde 404", async () => {
  catalog = new FakeCatalogRepository({ ...sampleCatalog, directAccess: null });

  await DirectAccessPage();

  expect(notFound).toHaveBeenCalled();
});

it("en un build sin API se genera sin precios ni botones de compra, con su h1", async () => {
  mockBuildWithoutApi = true;

  render(await DirectAccessPage());

  expect(screen.getByRole("heading", { level: 1, name: "Acceso directo" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Comprar acceso directo" })).not.toBeInTheDocument();
  expect(screen.queryByText(/\$/)).not.toBeInTheDocument();
  expect(notFound).not.toHaveBeenCalled();
});
