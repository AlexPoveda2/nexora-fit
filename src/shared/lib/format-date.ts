// Fechas de la API (ISO en UTC) para mostrarlas (guía front §7, «Números y fechas» de UX.md):
// `Intl.DateTimeFormat("es-CO", { dateStyle: "medium" })`. Siempre en la hora de Colombia: así un
// vencimiento a medianoche UTC no cambia de día según el reloj del celular, y el servidor y el
// navegador pintan lo mismo.
const DATE = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeZone: "America/Bogota" });

/** «22 oct 2027» (el formato exacto lo decide `Intl` del navegador). */
export function formatDate(iso: string): string {
  return DATE.format(new Date(iso));
}
