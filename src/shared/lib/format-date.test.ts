import { formatDate } from "./format-date";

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
