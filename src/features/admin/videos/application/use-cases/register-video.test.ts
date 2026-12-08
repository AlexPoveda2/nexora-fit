import { FakeVideosRepository } from "@/test/fakes/fake-videos-repository";

import { registerVideo } from "./register-video";

const draft = {
  id: " box-gol-003 ",
  title: "  Gancho  ",
  description: " ",
  sport: "BOX",
  category: "GOL",
  suggestedLevel: null,
};

describe("registerVideo", () => {
  it("normaliza el ID y limpia los textos antes de registrar", async () => {
    const repo = new FakeVideosRepository();

    const video = await registerVideo(repo, draft);

    expect(repo.registered).toEqual([
      { ...draft, id: "BOX-GOL-003", title: "Gancho", description: "" },
    ]);
    expect(video).toMatchObject({ id: "BOX-GOL-003", status: "draft", usedIn: [] });
  });

  it("no llama a la API con un ID de otra categoría", async () => {
    const repo = new FakeVideosRepository();

    await expect(registerVideo(repo, { ...draft, id: "BOX-GUA-001" })).rejects.toMatchObject({
      code: "INVALID_VIDEO_ID",
    });
    expect(repo.registered).toHaveLength(0);
  });
});
