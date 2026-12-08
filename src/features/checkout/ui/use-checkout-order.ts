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
 * estado final con un tope de 5 min (guía front §9.2). `timedOut` pasa a `true` al llegar al
 * tope, para que la pantalla cambie «Estamos confirmando tu pago…» por el aviso del correo.
 * Después del tope, volver a la pestaña consulta una vez más (`staleTime` 0): con PSE o Nequi la
 * persona suele irse a la app del banco y volver.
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
    refetchInterval: ({ state }) =>
      shouldKeepPolling(state.data, Date.now() - startedAt) ? PAYMENT_POLL_INTERVAL_MS : false,
  });

  return {
    /** `null` si este navegador no tiene una orden vigente; `undefined` mientras carga o si falló. */
    order: query.data,
    error: query.error,
    isPending: query.isPending,
    refetch: query.refetch,
    timedOut,
  };
}
