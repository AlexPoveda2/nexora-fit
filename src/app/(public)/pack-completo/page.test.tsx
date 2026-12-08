import { render, screen } from "@testing-library/react";
import { notFound } from "next/navigation";

import { FakeCatalogRepository, sampleCatalog } from "@/test/fakes/fake-catalog-repository";

import PackPage from "./page";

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

it("encabeza con el pack, muestra sus deportes y cierra con la compra", async () => {
  render(await PackPage());

  expect(
    screen.getByRole("heading", { level: 1, name: "Llévate los 4 deportes" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Los deportes del pack" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Boxeo" })).toHaveAttribute("href", "/planes/boxeo");
  expect(screen.getByRole("heading", { name: "Qué incluye cada plan" })).toBeInTheDocument();
  expect(screen.getAllByRole("link", { name: "Comprar pack completo" })).toHaveLength(2);
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
});

it("sin pack a la venta responde 404", async () => {
  catalog = new FakeCatalogRepository({ ...sampleCatalog, pack: null });

  await PackPage();

  expect(notFound).toHaveBeenCalled();
});

it("en un build sin API se genera sin precios ni botones de compra, con su h1", async () => {
  mockBuildWithoutApi = true;

  render(await PackPage());

  expect(screen.getByRole("heading", { level: 1, name: "Pack completo" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Comprar pack completo" })).not.toBeInTheDocument();
  expect(screen.queryByText(/\$/)).not.toBeInTheDocument();
  expect(notFound).not.toHaveBeenCalled();
});
