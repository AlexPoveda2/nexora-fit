import { FakeVideosRepository } from "@/test/fakes/fake-videos-repository";

import { createCategory } from "./create-category";

describe("createCategory", () => {
  it("manda el código en mayúsculas y el nombre sin espacios de más", async () => {
    const repo = new FakeVideosRepository();

    const category = await createCategory(repo, {
      sport: "BOX",
      category: { code: " def ", name: " Defensa ", position: null },
    });

    expect(repo.createdCategories).toEqual([
      { sport: "BOX", category: { code: "DEF", name: "Defensa", position: null } },
    ]);
    expect(category).toMatchObject({ code: "DEF", name: "Defensa" });
  });

  it("rechaza un código que no son 3 letras sin llamar a la API", async () => {
    const repo = new FakeVideosRepository();

    await expect(
      createCategory(repo, {
        sport: "BOX",
        category: { code: "DE1", name: "Defensa", position: null },
      }),
    ).rejects.toMatchObject({ code: "INVALID_CATEGORY" });
    expect(repo.createdCategories).toHaveLength(0);
  });
});
