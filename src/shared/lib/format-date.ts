// Fechas de la API (ISO en UTC) para mostrarlas (guía front §7, «Números y fechas» de UX.md):
// `Intl.DateTimeFormat("es-CO", { dateStyle: "medium" })`. Siempre en la hora de Colombia: así un
// vencimiento a medianoche UTC no cambia de día según el reloj del celular, y el servidor y el
// navegador pintan lo mismo.
const DATE = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeZone: "America/Bogota" });

/**
 * «22/10/2027» (el formato exacto lo decide `Intl` del navegador). Una fecha que no se puede leer
 * no rompe la pantalla (`Intl` lanza `RangeError`): se muestra «fecha por confirmar».
 */
export function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "fecha por confirmar" : DATE.format(date);
}

const DATE_TIME = new Intl.DateTimeFormat("es-CO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Bogota",
});

/** Fecha y hora de Colombia, para lo que vence en horas (un link de pago de 72 h). */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "fecha por confirmar" : DATE_TIME.format(date);
}
