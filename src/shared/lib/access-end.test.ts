import { lastMoment } from "./access-end";
import { formatDate } from "./format-date";

describe("lastMoment", () => {
  it("ends_at es exclusivo: ajustado hasta el 31 termina el 1 a medianoche de Colombia", () => {
    expect(lastMoment("2027-01-01T05:00:00Z")).toBe("2027-01-01T04:59:59.999Z");
    expect(formatDate(lastMoment("2027-01-01T05:00:00Z"))).toBe(
      formatDate("2026-12-31T12:00:00-05:00"),
    );
  });

  it("uno que termina a media tarde sirve hasta ese mismo día", () => {
    expect(formatDate(lastMoment("2027-01-07T19:30:00Z"))).toBe(formatDate("2027-01-07T19:30:00Z"));
  });

  it("una fecha que no se puede leer no rompe la pantalla", () => {
    expect(lastMoment("mañana")).toBe("mañana");
    expect(formatDate(lastMoment("mañana"))).toBe("fecha por confirmar");
  });
});
