// Cotización de un producto para /checkout/[producto] (`GET /products/{slug}`, endpoints §4).
// Los tres montos los calcula la API (con sesión de alumno aplica el crédito, ajuste A4): el
// front los muestra tal cual y nunca hace la resta (guía front §7).

import type { PurchaseLevel } from "@/shared/domain/purchase-levels";

/** El alumno con sesión en este navegador: con él se compra (y se aplica el crédito). */
export type SessionStudent = { name: string; email: string };

/** Una duración a la venta (politicas.md `DUR-1`), con el precio sin crédito. */
export type DurationOption = { months: number; accessDays: number; priceCop: number };

export type Quote = {
  slug: string;
  name: string;
  /**
   * La duración cotizada (1, 3, 6 o 12 meses), o `null` en el acceso directo y el plan
   * personalizado, que no tienen duraciones para elegir.
   */
  months: number | null;
  /** Las duraciones a la venta, de la más corta a la más larga; vacío si no se elige. */
  options: DurationOption[];
  /** Días de acceso que da la compra en la duración cotizada. */
  accessDays: number;
  /** Slugs de los planes que desbloquea (`["boxeo"]`, los 4 en el pack, vacío en acceso directo). */
  includes: string[];
  /**
   * El nivel cotizado de un plan o el pack (politicas.md `NIV-1`, `NIV-2`; Básico si no se pidió
   * ninguno), o `null` en lo que no tiene niveles (acceso directo, plan personalizado).
   */
  level: PurchaseLevel | null;
  priceCop: number;
  /**
   * Descuento por subir de nivel (politicas.md `NIV-4`): el Intermedio para quien compró el
   * Básico. 0 si no aplica. `totalCop = priceCop - levelDiscountCop - creditCop` lo calcula la API.
   */
  levelDiscountCop: number;
  /** El porcentaje de ese descuento (20 por defecto, lo fija Sam); 0 si no aplica. */
  levelDiscountPct: number;
  creditCop: number;
  totalCop: number;
  /** Por qué hay crédito ("Ya pagaste Boxeo"), o `null` si no hay. */
  creditReason: string | null;
  /**
   * Lo que le queda sin usar a sus planes sueltos y no cabe en esta duración del pack: se pierde
   * si sigue con ella (politicas.md `PAK-5`). 0 si no se pierde nada.
   */
  creditLostCop: number;
  /** La duración más corta, más larga que esta, en la que no pierde nada; `null` si ninguna. */
  suggestedMonths: number | null;
  /**
   * Hay una sesión de alumno válida en este navegador (#239 del back). Solo entonces se pide
   * `/me` para llenar nombre y correo: un visitante no deja un 401 en la consola.
   */
  hasSession: boolean;
};
