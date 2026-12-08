import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { useContainer } from "@/core/use-container";

import { redeemCode, type RedeemInput } from "../application/use-cases/redeem-code";

/** Adonde se entra con el código: el área del alumno (planeación §2.2). */
export const STUDENT_HOME_PATH = "/mis-planes";

/** Aviso cuando entrar cerró la sesión más antigua (límite de 3 dispositivos, planeación §5.5). */
export const REPLACED_DEVICE_NOTICE =
  "Cerramos tu sesión en el dispositivo más antiguo: tu código funciona en máximo 3.";

/**
 * Entrar con el código (guía front §3). Al entrar saca de la caché los datos del alumno, que
 * pueden ser de otra sesión en este navegador, avisa si se cerró un dispositivo viejo (el aviso
 * sigue visible en la página siguiente) y va a «Mis planes».
 */
export function useRedeemCode() {
  const { access } = useContainer();
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: (input: RedeemInput) => redeemCode(access, input),
    onSuccess: ({ replacedOldestDevice }) => {
      queryClient.removeQueries({ queryKey: ["overview"] });
      queryClient.removeQueries({ queryKey: ["me"] });
      if (replacedOldestDevice) toast.info(REPLACED_DEVICE_NOTICE);
      router.push(STUDENT_HOME_PATH);
    },
  });
}
