import { FakeCatalogRepository, sampleCatalog } from "@/test/fakes/fake-catalog-repository";

import sitemap from "./sitemap";

let catalog = new FakeCatalogRepository();
jest.mock("@/core/server-container", () => ({
  getServerContainer: () => ({ catalog }),
}));
jest.mock("@/shared/infrastructure/site", () => ({
  siteUrl: new URL("https://nexorafit.com"),
  indexable: true,
}));

let mockBuildWithoutApi = false;
jest.mock("@/core/build-phase", () => ({
  readOrSkipDuringBuild: <T>(read: () => Promise<T>) =>
    mockBuildWithoutApi ? Promise.resolve(null) : read(),
}));

beforeEach(() => {
  catalog = new FakeCatalogRepository();
  mockBuildWithoutApi = false;
});

const urls = async () => (await sitemap()).map((entry) => entry.url);

it("lista la landing, cada deporte, el pack y el acceso directo con URL absolutas", async () => {
  expect(await urls()).toEqual([
    "https://nexorafit.com/",
    ...sampleCatalog.plans.map((plan) => `https://nexorafit.com/planes/${plan.slug}`),
    "https://nexorafit.com/pack-completo",
    "https://nexorafit.com/acceso-directo",
  ]);
});

it("sin pack a la venta no lista /pack-completo", async () => {
  catalog = new FakeCatalogRepository({ ...sampleCatalog, pack: null });

  expect(await urls()).not.toContain("https://nexorafit.com/pack-completo");
});

it("sin API en el build quedan solo las páginas fijas", async () => {
  mockBuildWithoutApi = true;

  expect(await urls()).toEqual(["https://nexorafit.com/", "https://nexorafit.com/acceso-directo"]);
});
