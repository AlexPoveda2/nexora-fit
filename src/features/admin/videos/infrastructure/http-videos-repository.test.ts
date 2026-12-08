import type { AxiosInstance } from "axios";

import { NO_VIDEO_FILTERS } from "../domain/video-filters";

import { HttpVideosRepository } from "./http-videos-repository";

// Prueba de contrato (guía front §11.2): respuestas reales de la API local de develop.
const pageResponse = {
  items: [
    {
      id: "BOX-GOL-001",
      title: "Golpe recto",
      sport: "BOX",
      category: "GOL",
      suggested_level: null,
      status: "ready",
      upload_status: null,
      duration_s: null,
    },
  ],
  total: 5,
  page: 1,
  page_size: 20,
};

const sportsResponse = [
  {
    code: "BOX",
    name: "Boxeo",
    categories: [
      { id: "4862c066-612d-4c08-b465-ad4d1a1cb7c8", code: "GOL", name: "Golpes", position: 1 },
    ],
  },
  { code: "GEN", name: "General", categories: [] },
];

function fakeHttp(get: jest.Mock) {
  const http = { get };
  return { http, repo: new HttpVideosRepository(http as unknown as AxiosInstance) };
}

describe("HttpVideosRepository", () => {
  it("pide la página sin mandar los filtros vacíos y mapea a camelCase", async () => {
    const { http, repo } = fakeHttp(jest.fn().mockResolvedValue({ data: pageResponse }));

    const page = await repo.list(NO_VIDEO_FILTERS, 20);

    expect(http.get).toHaveBeenCalledWith("/api/v1/admin/videos", {
      params: { page: 1, page_size: 20 },
    });
    expect(page).toEqual({
      items: [
        {
          id: "BOX-GOL-001",
          title: "Golpe recto",
          sport: "BOX",
          category: "GOL",
          suggestedLevel: null,
          status: "ready",
          uploadStatus: null,
          durationS: null,
        },
      ],
      total: 5,
      page: 1,
      pageSize: 20,
    });
  });

  it("manda búsqueda, deporte, categoría, estado y página", async () => {
    const { http, repo } = fakeHttp(jest.fn().mockResolvedValue({ data: pageResponse }));

    await repo.list(
      { q: "golpe", sport: "BOX", category: "GOL", status: "processing", page: 3 },
      20,
    );

    expect(http.get).toHaveBeenCalledWith("/api/v1/admin/videos", {
      params: {
        q: "golpe",
        sport: "BOX",
        category: "GOL",
        status: "processing",
        page: 3,
        page_size: 20,
      },
    });
  });

  it("nunca manda una categoría sin deporte (la API responde 422)", async () => {
    const { http, repo } = fakeHttp(jest.fn().mockResolvedValue({ data: pageResponse }));

    await repo.list({ ...NO_VIDEO_FILTERS, category: "GOL" }, 20);

    expect(http.get.mock.calls[0][1].params).not.toHaveProperty("category");
  });

  it("trae los deportes con sus categorías", async () => {
    const { http, repo } = fakeHttp(jest.fn().mockResolvedValue({ data: sportsResponse }));

    await expect(repo.sports()).resolves.toEqual(sportsResponse);
    expect(http.get).toHaveBeenCalledWith("/api/v1/admin/sports");
  });
});
