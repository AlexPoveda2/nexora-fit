import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { useContainer } from "@/core/use-container";

import { startCheckout, type StartCheckoutInput } from "../application/use-cases/start-checkout";

/** Crea la orden y abre el Widget; al terminar el pago en el Widget lleva a /pago/resultado. */
export function useStartCheckout() {
  const { checkout, paymentWidget } = useContainer();
  const router = useRouter();
  // Si la persona se va de la página mientras el Widget carga, no se abre encima de otra.
  const abort = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    abort.current = controller;
    return () => controller.abort();
  }, []);

  return useMutation({
    mutationFn: (input: StartCheckoutInput) =>
      startCheckout({ checkout, paymentWidget }, input, {
        onPaymentFinished: (path) => router.push(path),
        signal: abort.current?.signal,
      }),
  });
}
