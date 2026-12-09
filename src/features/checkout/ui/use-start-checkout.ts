import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { useContainer } from "@/core/use-container";

import {
  orderKey,
  startCheckout,
  type StartCheckoutInput,
} from "../application/use-cases/start-checkout";
import { canReopenOrder, type CreatedOrder } from "../domain/order";

/**
 * Crea la orden y abre el Widget; al terminar el pago en el Widget lleva a /pago/resultado. Si la
 * persona cierra el Widget sin pagar y vuelve a «Pagar» con los mismos datos, se reabre la misma
 * orden mientras no venza (con sesión, el crédito queda reservado en ella).
 */
export function useStartCheckout() {
  const { checkout, paymentWidget } = useContainer();
  const router = useRouter();
  // Órdenes creadas en esta página, por datos del formulario.
  const orders = useRef(new Map<string, CreatedOrder>());
  // Si la persona se va de la página mientras el Widget carga, no se abre encima de otra.
  const abort = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    abort.current = controller;
    return () => controller.abort();
  }, []);

  const mutation = useMutation({
    mutationFn: (input: StartCheckoutInput) => {
      const key = orderKey(input);
      return startCheckout({ checkout, paymentWidget }, input, {
        onPaymentFinished: (path) => router.push(path),
        signal: abort.current?.signal,
        previous: orders.current.get(key),
        onOrder: (order) => orders.current.set(key, order),
      });
    },
  });

  /**
   * Con estos datos ya hay una orden que se puede reabrir: no hace falta otro captcha (no se crea
   * nada en la API).
   */
  const canReopen = (input: Omit<StartCheckoutInput, "captchaToken">) => {
    const order = orders.current.get(orderKey({ ...input, captchaToken: "" }));
    return order !== undefined && canReopenOrder(order, Date.now());
  };

  return { ...mutation, canReopen };
}
