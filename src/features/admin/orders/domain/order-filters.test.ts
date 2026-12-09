import {
  activeFilterCount,
  filtersFromParams,
  filtersToParams,
  isDay,
  isInvertedRange,
  NO_ORDER_FILTERS,
  withFilters,
} from "./order-filters";

const PRODUCT = "a4a5549b-040f-4e02-87d1-5acb6d2fe427";

describe("filtros de órdenes en la URL", () => {
  it("van y vuelven de la URL con nombres en español", () => {
    const filters = {
      q: "laura",
      status: "approved" as const,
      productId: PRODUCT,
      from: "2026-12-01",
      to: "2026-12-08",
      page: 3,
    };

    const params = filtersToParams(filters);

    expect(params.toString()).toBe(
      `q=laura&estado=approved&producto=${PRODUCT}&desde=2026-12-01&hasta=2026-12-08&pagina=3`,
    );
    expect(filtersFromParams(params)).toEqual(filters);
  });

  it("sin filtros la URL queda limpia", () => {
    expect(filtersToParams(NO_ORDER_FILTERS).toString()).toBe("");
  });

  it("ignora lo que no tiene forma válida en vez de romper la lista", () => {
    const filters = filtersFromParams(
      new URLSearchParams(
        "estado=pagada&producto=plan-boxeo&desde=2026-02-30&hasta=ayer&pagina=-2",
      ),
    );

    expect(filters).toEqual(NO_ORDER_FILTERS);
  });
});

describe("isDay", () => {
  it("acepta solo días reales YYYY-MM-DD", () => {
    expect(isDay("2026-12-08")).toBe(true);
    expect(isDay("2028-02-29")).toBe(true);
    expect(isDay("2026-02-29")).toBe(false);
    expect(isDay("2026-13-01")).toBe(false);
    expect(isDay("8/12/2026")).toBe(false);
    expect(isDay(null)).toBe(false);
  });
});

describe("withFilters", () => {
  it("vuelve a la página 1 al cambiar un filtro", () => {
    expect(withFilters({ ...NO_ORDER_FILTERS, page: 4 }, { status: "pending" })).toEqual({
      ...NO_ORDER_FILTERS,
      status: "pending",
      page: 1,
    });
  });
});

describe("activeFilterCount e isInvertedRange", () => {
  it("cuenta los filtros del panel sin la búsqueda", () => {
    expect(
      activeFilterCount({ ...NO_ORDER_FILTERS, q: "x", status: "approved", from: "2026-12-01" }),
    ).toBe(2);
  });

  it("detecta «Desde» después de «Hasta»", () => {
    expect(isInvertedRange({ ...NO_ORDER_FILTERS, from: "2026-12-09", to: "2026-12-01" })).toBe(
      true,
    );
    expect(isInvertedRange({ ...NO_ORDER_FILTERS, from: "2026-12-01", to: "2026-12-01" })).toBe(
      false,
    );
    expect(isInvertedRange({ ...NO_ORDER_FILTERS, from: "2026-12-09" })).toBe(false);
  });
});
