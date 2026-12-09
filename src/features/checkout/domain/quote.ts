// Cotización de un producto para /checkout/[producto] (`GET /products/{slug}`, endpoints §4).
// Los tres montos los calcula la API (con sesión de alumno aplica el crédito, ajuste A4): el
// front los muestra tal cual y nunca hace la resta (guía front §7).

/** El alumno con sesión en este navegador: con él se compra (y se aplica el crédito). */
export type SessionStudent = { name: string; email: string };

export type Quote = {
  slug: string;
  name: string;
  /** Días de acceso que da la compra (365 en planes y pack, 30 en acceso directo). */
  accessDays: number;
  /** Slugs de los planes que desbloquea (`["boxeo"]`, los 4 en el pack, vacío en acceso directo). */
  includes: string[];
  priceCop: number;
  creditCop: number;
  totalCop: number;
  /** Por qué hay crédito ("Ya pagaste Boxeo"), o `null` si no hay. */
  creditReason: string | null;
  /**
   * Hay una sesión de alumno válida en este navegador (#239 del back). Solo entonces se pide
   * `/me` para llenar nombre y correo: un visitante no deja un 401 en la consola.
   */
  hasSession: boolean;
};
