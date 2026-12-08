import { checkVideoId, normalizeVideoId, videoIdProblem } from "./video-id";

describe("ID de video", () => {
  it("normaliza espacios y minúsculas", () => {
    expect(normalizeVideoId(" box-gol-001 ")).toBe("BOX-GOL-001");
  });

  it.each(["BOX-GOL-1", "BOXGOL001", "BOX-GO-001", "BOX-GOL-000", "BOX-GOL-0011"])(
    "«%s» no tiene la forma BOX-GOL-001",
    (raw) => {
      expect(videoIdProblem(raw, "BOX", "GOL")).toBe("format");
    },
  );

  it("exige el prefijo del deporte y la categoría elegidos", () => {
    expect(videoIdProblem("BOX-GUA-001", "BOX", "GOL")).toBe("prefix");
    expect(videoIdProblem("CAL-GOL-001", "BOX", "GOL")).toBe("prefix");
    expect(videoIdProblem("XXX-GOL-001", "BOX", "GOL")).toBe("prefix");
    expect(videoIdProblem("box-gol-999", "BOX", "GOL")).toBeNull();
  });

  it("checkVideoId devuelve el ID normalizado o falla con INVALID_VIDEO_ID", () => {
    expect(checkVideoId("box-gol-003", "BOX", "GOL")).toBe("BOX-GOL-003");
    expect(() => checkVideoId("BOX-GOL-3", "BOX", "GOL")).toThrow(
      expect.objectContaining({ code: "INVALID_VIDEO_ID", status: 422 }),
    );
  });
});
