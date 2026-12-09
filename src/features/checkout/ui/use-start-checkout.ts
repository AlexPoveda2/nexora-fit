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
 * persona cierra el Widget sin pagar y vuelve a «Pagar» con el mismo producto y correo, se reabre
 * la misma orden mientras siga pendiente y no venza (con sesión, el crédito queda reservado en
 * ella). Solo se guarda la última: es la que apunta la cookie `nxf_checkout`.
 */
export function useStartCheckout() {
  const { checkout, paymentWidget } = useContainer();
  const router = useRouter();
  // La última orden creada en esta página, con su clave (producto y correo).
  const last = useRef<{ key: string; order: CreatedOrder } | null>(null);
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
        previous: last.current?.key === key ? last.current.order : null,
        onOrder: (order) => {
          last.current = { key, order };
        },
      });
    },
  });

  /**
   * Con estos datos ya hay una orden que se puede reabrir: no hace falta otro captcha (no se crea
   * nada en la API).
   */
  const canReopen = (input: Pick<StartCheckoutInput, "productSlug" | "email">) => {
    const previous = last.current;
    return (
      previous !== null &&
      previous.key === orderKey(input) &&
      canReopenOrder(previous.order, Date.now())
    );
  };

  return { ...mutation, canReopen };
}
