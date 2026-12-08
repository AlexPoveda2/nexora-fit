import { AppError, unknownVideoIds } from "./errors";

describe("unknownVideoIds", () => {
  it("lee los IDs de details.video_ids, la forma que manda la API", () => {
    const error = new AppError("UNKNOWN_VIDEO_IDS", 422, "Hay videos que no existen.", {
      video_ids: ["BOX-GOL-098", "BOX-GOL-099"],
    });

    expect(unknownVideoIds(error)).toEqual(["BOX-GOL-098", "BOX-GOL-099"]);
  });

  it("acepta details como arreglo por compatibilidad", () => {
    const error = new AppError("UNKNOWN_VIDEO_IDS", 422, undefined, ["BOX-GOL-098"]);

    expect(unknownVideoIds(error)).toEqual(["BOX-GOL-098"]);
  });

  it("ignora lo que no sea texto, los vacíos y los repetidos", () => {
    const error = new AppError("UNKNOWN_VIDEO_IDS", 422, undefined, {
      video_ids: ["BOX-GOL-098", 7, null, "", "  ", "BOX-GOL-098"],
    });

    expect(unknownVideoIds(error)).toEqual(["BOX-GOL-098"]);
  });

  it.each([
    ["sin details", new AppError("UNKNOWN_VIDEO_IDS", 422)],
    ["details sin video_ids", new AppError("UNKNOWN_VIDEO_IDS", 422, undefined, { otro: 1 })],
    [
      "video_ids que no es lista",
      new AppError("UNKNOWN_VIDEO_IDS", 422, undefined, { video_ids: "X" }),
    ],
    ["otro código", new AppError("VIDEO_IN_USE", 409, undefined, { video_ids: ["BOX-GOL-001"] })],
    ["un error que no es AppError", new Error("boom")],
  ])("devuelve [] %s", (_caso, error) => {
    expect(unknownVideoIds(error)).toEqual([]);
  });
});
