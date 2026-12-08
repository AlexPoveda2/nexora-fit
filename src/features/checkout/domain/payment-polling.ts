// Consulta del resultado del pago en /pago/resultado (guía front §9.2, planeación front §6): se
// pregunta a la API cada 3 s mientras la orden sigue pendiente, con un tope de 5 min. Con PSE o
// Nequi el pago puede tardar más; pasado el tope la página avisa que el código llega al correo.

import { isTerminal, type CurrentOrder } from "./order";

/** Cada cuánto se vuelve a consultar la orden mientras está `pending`. */
export const PAYMENT_POLL_INTERVAL_MS = 3_000;

/** Tope de la consulta automática, contado desde que se abre la página. */
export const PAYMENT_POLL_TIMEOUT_MS = 5 * 60_000;

/**
 * `true` si hay que programar otra consulta dentro de `PAYMENT_POLL_INTERVAL_MS`. Se deja de
 * preguntar cuando la orden llegó a un estado final, cuando este navegador no tiene orden
 * (`null`) o todavía no hay respuesta (`undefined`: la primera consulta falló y la pantalla
 * ofrece «Reintentar»), y cuando la siguiente consulta ya caería en el tope o después.
 * `elapsedMs` es el tiempo desde que se abrió la página: el dominio no lee el reloj.
 */
export function shouldKeepPolling(
  order: CurrentOrder | null | undefined,
  elapsedMs: number,
): boolean {
  if (!order) return false;
  return (
    !isTerminal(order.status) && elapsedMs + PAYMENT_POLL_INTERVAL_MS < PAYMENT_POLL_TIMEOUT_MS
  );
}
