import {
  activeFilterCount,
  filtersFromParams,
  filtersToParams,
  hasAnyFilter,
  NO_VIDEO_FILTERS,
  pageCount,
  pageRange,
  withFilters,
} from "./video-filters";

describe("filtros de la lista de videos", () => {
  it("lee los filtros de la URL y normaliza los códigos", () => {
    const params = new URLSearchParams("q=golpe&deporte=box&categoria=gol&estado=ready&pagina=3");

    expect(filtersFromParams(params)).toEqual({
      q: "golpe",
      sport: "BOX",
      category: "GOL",
      status: "ready",
      page: 3,
    });
  });

  it("ignora lo que no tiene forma válida en vez de romper la lista", () => {
    const params = new URLSearchParams("deporte=boxeo&categoria=GOL&estado=listo&pagina=-2");

    expect(filtersFromParams(params)).toEqual(NO_VIDEO_FILTERS);
  });

  it("recorta la búsqueda y la página a los topes de la API", () => {
    const params = new URLSearchParams({ q: "a".repeat(150), pagina: "200000" });

    expect(filtersFromParams(params)).toMatchObject({ q: "a".repeat(120), page: 100_000 });
  });

  it("no acepta una categoría sin deporte (la API la rechaza con 422)", () => {
    expect(filtersFromParams(new URLSearchParams("categoria=GOL")).category).toBeNull();
  });

  it("escribe en la URL solo los filtros puestos y omite la página 1", () => {
    expect(filtersToParams(NO_VIDEO_FILTERS).toString()).toBe("");
    expect(
      filtersToParams({
        q: "recto",
        sport: "BOX",
        category: "GOL",
        status: "draft",
        page: 2,
      }).toString(),
    ).toBe("q=recto&deporte=BOX&categoria=GOL&estado=draft&pagina=2");
  });

  it("vuelve a la página 1 al cambiar un filtro", () => {
    const current = { ...NO_VIDEO_FILTERS, page: 4 };

    expect(withFilters(current, { status: "failed" })).toMatchObject({ status: "failed", page: 1 });
  });

  it("quita la categoría al cambiar o quitar el deporte", () => {
    const current = { ...NO_VIDEO_FILTERS, sport: "BOX", category: "GOL" };

    expect(withFilters(current, { sport: "CAL" }).category).toBeNull();
    expect(withFilters(current, { sport: null }).category).toBeNull();
    expect(withFilters(current, { q: "recto" }).category).toBe("GOL");
  });

  it("cuenta los filtros puestos sin la búsqueda", () => {
    const filters = { ...NO_VIDEO_FILTERS, q: "recto", sport: "BOX", status: "ready" as const };

    expect(activeFilterCount(filters)).toBe(2);
    expect(hasAnyFilter({ ...NO_VIDEO_FILTERS, q: "recto" })).toBe(true);
    expect(hasAnyFilter(NO_VIDEO_FILTERS)).toBe(false);
  });

  it("calcula el rango y la cantidad de páginas", () => {
    expect(pageRange(2, 20, 17, 37)).toEqual({ from: 21, to: 37, total: 37 });
    expect(pageRange(1, 20, 0, 0)).toBeNull();
    expect(pageCount(37, 20)).toBe(2);
    expect(pageCount(0, 20)).toBe(1);
  });
});
