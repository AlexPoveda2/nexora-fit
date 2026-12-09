import { formatDate, formatDateTime } from "./format-date";

const colombia = new Intl.DateTimeFormat("es-CO", {
  dateStyle: "medium",
  timeZone: "America/Bogota",
});

it("muestra la fecha en la hora de Colombia, no en UTC", () => {
  // 00:05 UTC del 23 es todavía el 22 en Bogotá (UTC−5).
  const iso = "2027-10-23T00:05:50.428005Z";

  expect(formatDate(iso)).toBe(colombia.format(new Date("2027-10-22T12:00:00Z")));
});

it("una fecha ilegible no rompe la pantalla", () => {
  expect(formatDate("")).toBe("fecha por confirmar");
});

it("formatDateTime incluye la hora de Colombia", () => {
  // 02:29 UTC del 12 son las 9:29 p. m. del 11 en Bogotá.
  const text = formatDateTime("2026-12-12T02:29:30Z");

  expect(text).toContain(colombia.format(new Date("2026-12-11T12:00:00Z")));
  expect(text).toMatch(/9:29/);
  expect(formatDateTime("x")).toBe("fecha por confirmar");
});
