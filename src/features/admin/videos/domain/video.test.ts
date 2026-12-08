import { categoryLabel, formatDuration, replacementNote } from "./video";

const sports = [
  {
    code: "BOX",
    name: "Boxeo",
    categories: [{ id: "c1", code: "GOL", name: "Golpes", position: 1 }],
  },
];

describe("video", () => {
  it("formatea la duración en minutos y segundos", () => {
    expect(formatDuration(95)).toBe("1:35");
    expect(formatDuration(5)).toBe("0:05");
    expect(formatDuration(null)).toBeNull();
  });

  it("muestra el nombre del deporte y la categoría, o sus códigos si aún no llegan", () => {
    expect(categoryLabel(sports, "BOX", "GOL")).toBe("Boxeo · Golpes");
    expect(categoryLabel(undefined, "BOX", "GOL")).toBe("BOX · GOL");
    expect(categoryLabel(sports, "BOX", "GUA")).toBe("Boxeo · GUA");
  });

  it("avisa de un reemplazo en curso o fallido solo si el video ya se ve", () => {
    expect(replacementNote({ status: "ready", uploadStatus: "uploading" })).toBe(
      "Versión nueva en proceso",
    );
    expect(replacementNote({ status: "ready", uploadStatus: "failed" })).toBe(
      "La versión nueva falló",
    );
    expect(replacementNote({ status: "ready", uploadStatus: null })).toBeNull();
    expect(replacementNote({ status: "processing", uploadStatus: "processing" })).toBeNull();
  });
});
