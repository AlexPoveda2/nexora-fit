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

// Respuestas reales de la API local de develop (BOX-GOL-001 se usa en el plan Boxeo).
const detailResponse = {
  id: "BOX-GOL-001",
  title: "Golpe recto",
  sport: "BOX",
  category: "GOL",
  suggested_level: null,
  status: "ready",
  upload_status: null,
  duration_s: null,
  description: "",
  version: 1,
  size_mb: null,
  used_in: [
    { id: "03a46d0f-99ff-4260-ba29-ad7a3f68af44", slug: "boxeo", name: "Boxeo", is_custom: false },
  ],
};

const detail = {
  id: "BOX-GOL-001",
  title: "Golpe recto",
  sport: "BOX",
  category: "GOL",
  suggestedLevel: null,
  status: "ready",
  uploadStatus: null,
  durationS: null,
  description: "",
  version: 1,
  sizeMb: null,
  usedIn: [
    { id: "03a46d0f-99ff-4260-ba29-ad7a3f68af44", slug: "boxeo", name: "Boxeo", isCustom: false },
  ],
};

// Forma de `UploadTicketResponse` (en local la API responde 503: la firma sale de Bunny).
const ticketResponse = {
  upload_id: "6f0e8a52-3d1b-4c7e-9a55-0b8f7c2d1e3a",
  provider: "bunny",
  method: "tus",
  endpoint: "https://video.bunnycdn.com/tusupload",
  headers: {
    AuthorizationSignature: "firma",
    AuthorizationExpire: "1765220400",
    VideoId: "6f0e8a52-3d1b-4c7e-9a55-0b8f7c2d1e3a",
    LibraryId: "12345",
  },
  metadata: { title: "Golpe recto" },
  expires_at: "2026-12-08T19:00:00Z",
};

function fullHttp() {
  const http = {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn().mockResolvedValue({ data: undefined }),
  };
  return { http, repo: new HttpVideosRepository(http as unknown as AxiosInstance) };
}

describe("HttpVideosRepository: registrar, editar, borrar y subir", () => {
  it("pide el siguiente ID de la categoría", async () => {
    const { http, repo } = fullHttp();
    http.get.mockResolvedValue({ data: { id: "BOX-GOL-025" } });

    await expect(repo.nextId("BOX", "GOL")).resolves.toBe("BOX-GOL-025");
    expect(http.get).toHaveBeenCalledWith("/api/v1/admin/videos/next-id", {
      params: { sport: "BOX", category: "GOL" },
    });
  });

  it("registra con snake_case y devuelve el detalle", async () => {
    const { http, repo } = fullHttp();
    http.post.mockResolvedValue({ data: detailResponse });

    const video = await repo.register({
      id: "BOX-GOL-001",
      title: "Golpe recto",
      description: "",
      sport: "BOX",
      category: "GOL",
      suggestedLevel: "basic",
    });

    expect(http.post).toHaveBeenCalledWith("/api/v1/admin/videos", {
      id: "BOX-GOL-001",
      title: "Golpe recto",
      description: "",
      sport: "BOX",
      category: "GOL",
      suggested_level: "basic",
    });
    expect(video).toEqual(detail);
  });

  it("trae el detalle con los planes donde se usa", async () => {
    const { http, repo } = fullHttp();
    http.get.mockResolvedValue({ data: detailResponse });

    await expect(repo.get("BOX-GOL-001")).resolves.toEqual(detail);
    expect(http.get).toHaveBeenCalledWith("/api/v1/admin/videos/BOX-GOL-001");
  });

  it("edita mandando solo lo que cambia (null quita el nivel)", async () => {
    const { http, repo } = fullHttp();
    http.patch.mockResolvedValue({ data: detailResponse });

    await repo.update("BOX-GOL-001", { title: "Golpe recto largo", suggestedLevel: null });

    expect(http.patch).toHaveBeenCalledWith("/api/v1/admin/videos/BOX-GOL-001", {
      title: "Golpe recto largo",
      suggested_level: null,
    });
  });

  it("borra el video", async () => {
    const { http, repo } = fullHttp();

    await repo.remove("BOX-GOL-001");

    expect(http.delete).toHaveBeenCalledWith("/api/v1/admin/videos/BOX-GOL-001");
  });

  it("crea una categoría (sin orden, no lo manda) y edita otra", async () => {
    const { http, repo } = fullHttp();
    const category = { id: "c1", code: "DEF", name: "Defensa", position: 3 };
    http.post.mockResolvedValue({ data: category });
    http.patch.mockResolvedValue({ data: category });

    await expect(
      repo.createCategory("BOX", { code: "DEF", name: "Defensa", position: null }),
    ).resolves.toEqual(category);
    await repo.updateCategory("c1", { position: 3 });

    expect(http.post).toHaveBeenCalledWith("/api/v1/admin/sports/BOX/categories", {
      code: "DEF",
      name: "Defensa",
    });
    expect(http.patch).toHaveBeenCalledWith("/api/v1/admin/categories/c1", { position: 3 });
  });

  it("pide la firma de subida y la mapea con la fecha de vencimiento", async () => {
    const { http, repo } = fullHttp();
    http.post.mockResolvedValue({ data: ticketResponse });

    const ticket = await repo.startUpload("BOX-GOL-001");

    expect(http.post).toHaveBeenCalledWith("/api/v1/admin/videos/BOX-GOL-001/upload");
    expect(ticket).toEqual({
      uploadId: ticketResponse.upload_id,
      provider: "bunny",
      method: "tus",
      endpoint: "https://video.bunnycdn.com/tusupload",
      headers: ticketResponse.headers,
      metadata: { title: "Golpe recto" },
      expiresAt: new Date("2026-12-08T19:00:00Z"),
    });
  });

  it("confirma la subida con su upload_id", async () => {
    const { http, repo } = fullHttp();
    http.post.mockResolvedValue({ data: { ...detailResponse, upload_status: "processing" } });

    const video = await repo.completeUpload("BOX-GOL-001", "6f0e8a52");

    expect(http.post).toHaveBeenCalledWith("/api/v1/admin/videos/BOX-GOL-001/upload/complete", {
      upload_id: "6f0e8a52",
    });
    expect(video.uploadStatus).toBe("processing");
  });
});
