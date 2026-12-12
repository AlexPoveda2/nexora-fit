import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { useContainer } from "@/core/use-container";

import {
  orderKey,
  startCheckout,
  type StartCheckoutInput,
} from "../application/use-cases/start-checkout";
import type { PayableOrder } from "../domain/order";

/**
 * Crea la orden y abre el Widget; al terminar el pago en el Widget lleva a /pago/resultado. Si la
 * persona cierra el Widget sin pagar y vuelve a «Pagar» con el mismo producto y correo, se reabre
 * la misma orden mientras siga pendiente y no venza (con sesión, el crédito queda reservado en
 * ella). Solo se guarda la última: es la que apunta la cookie `nxf_checkout`. Tras recargar, la
 * orden pendiente la busca el caso de uso en la API al pulsar «Pagar».
 */
/** Para saber desde fuera del formulario que se está abriendo un pago (`useIsMutating`). */
export const START_CHECKOUT_KEY = ["start-checkout"] as const;

export function useStartCheckout() {
  const { checkout, paymentWidget } = useContainer();
  const router = useRouter();
  // La última orden creada en esta página, con su clave (producto y correo).
  const last = useRef<{ key: string; order: PayableOrder } | null>(null);
  // Si la persona se va de la página mientras el Widget carga, no se abre encima de otra.
  const abort = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    abort.current = controller;
    return () => controller.abort();
  }, []);

  const mutation = useMutation({
    mutationKey: START_CHECKOUT_KEY,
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

  return mutation;
}
