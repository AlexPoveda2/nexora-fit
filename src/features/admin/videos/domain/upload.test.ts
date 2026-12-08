import {
  checkVideoFile,
  formatMegabytes,
  isTicketUsable,
  progressPercent,
  type UploadTicket,
} from "./upload";

const ticket = { expiresAt: new Date("2026-12-08T19:00:00Z") } as UploadTicket;

describe("subida de video", () => {
  it("la firma sirve hasta 10 minutos antes de vencer", () => {
    expect(isTicketUsable(ticket, new Date("2026-12-08T18:49:00Z"))).toBe(true);
    expect(isTicketUsable(ticket, new Date("2026-12-08T18:51:00Z"))).toBe(false);
  });

  it("acepta videos por tipo o, sin tipo, por extensión", () => {
    expect(() => checkVideoFile({ name: "a.mp4", type: "video/mp4", size: 10 })).not.toThrow();
    expect(() => checkVideoFile({ name: "IMG_0001.MOV", type: "", size: 10 })).not.toThrow();
    expect(() =>
      checkVideoFile({ name: "clase.mkv", type: "application/octet-stream", size: 10 }),
    ).not.toThrow();
  });

  it.each([
    { name: "notas.txt", type: "text/plain", size: 10 },
    { name: "foto.jpg", type: "", size: 10 },
    { name: "vacio.mp4", type: "video/mp4", size: 0 },
  ])("rechaza $name ($type, $size bytes)", (file) => {
    expect(() => checkVideoFile(file)).toThrow(
      expect.objectContaining({ code: "INVALID_VIDEO_FILE" }),
    );
  });

  it("el porcentaje no llega a 100 con solo lo enviado", () => {
    expect(progressPercent({ bytesSent: 0, bytesTotal: 0 })).toBe(0);
    expect(progressPercent({ bytesSent: 455, bytesTotal: 1000 })).toBe(45);
    expect(progressPercent({ bytesSent: 1000, bytesTotal: 1000 })).toBe(99);
  });

  it("muestra los megas con coma decimal", () => {
    expect(formatMegabytes(5.7 * 1024 * 1024)).toBe("5,7 MB");
    expect(formatMegabytes(150 * 1024 * 1024)).toBe("150 MB");
  });
});
