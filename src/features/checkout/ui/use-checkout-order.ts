import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { useContainer } from "@/core/use-container";

import {
  PAYMENT_POLL_INTERVAL_MS,
  PAYMENT_POLL_TIMEOUT_MS,
  shouldKeepPolling,
} from "../domain/payment-polling";

/** Clave de la orden de este navegador en la caché (planeación front §6). */
export const CHECKOUT_ORDER_QUERY_KEY = ["checkout-order"] as const;

/**
 * La orden de la cookie `nxf_checkout` (`GET /checkout/order`), consultada cada 3 s hasta un
 * estado final con un tope de 5 min (guía front §9.2).
 * - `timedOut` es `true` si se llegó al tope y la orden sigue `pending`: la pantalla cambia
 *   «Estamos confirmando tu pago…» por el aviso del correo.
 * - Después del tope, volver a la pestaña consulta una vez más (`staleTime` 0): con PSE o Nequi
 *   la persona suele irse a la app del banco y volver.
 * - Un error a mitad de la consulta no la corta (una falla de red pasajera en el celular): se
 *   sigue mostrando la última respuesta y se vuelve a preguntar a los 3 s.
 */
export function useCheckoutOrder() {
  const { checkout } = useContainer();
  // Se lee el reloj una sola vez, al montar: el tope cuenta desde que se abre la página.
  const [startedAt] = useState(() => Date.now());
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), PAYMENT_POLL_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, []);

  const query = useQuery({
    queryKey: CHECKOUT_ORDER_QUERY_KEY,
    queryFn: () => checkout.getCurrentOrder(),
    staleTime: 0,
    // Sin caché al salir de la página: una segunda compra en la misma pestaña no debe mostrar,
    // ni por un instante, el resultado (y el código) de la anterior.
    gcTime: 0,
    refetchInterval: ({ state }) =>
      shouldKeepPolling(state.data, Date.now() - startedAt) ? PAYMENT_POLL_INTERVAL_MS : false,
  });

  return {
    /** `null` si este navegador no tiene una orden vigente; `undefined` mientras carga o si falló. */
    order: query.data,
    error: query.error,
    isPending: query.isPending,
    /** Hay una consulta en curso (también al tocar «Reintentar» tras un error). */
    isFetching: query.isFetching,
    refetch: query.refetch,
    timedOut: timedOut && query.data?.status === "pending",
  };
}
