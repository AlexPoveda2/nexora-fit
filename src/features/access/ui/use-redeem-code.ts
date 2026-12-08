import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { useContainer } from "@/core/use-container";
import { STUDENT_HOME_PATH, STUDENT_QUERY_KEYS } from "@/shared/lib/student-session";

import { redeemCode, type RedeemInput } from "../application/use-cases/redeem-code";

/** Aviso cuando entrar cerró la sesión más antigua (límite de 3 dispositivos, planeación §5.5). */
export const REPLACED_DEVICE_NOTICE =
  "Cerramos tu sesión en el dispositivo más antiguo: tu código funciona en máximo 3.";

/**
 * Entrar con el código (guía front §3). Al entrar saca de la caché los datos del alumno, que
 * pueden ser de otra sesión en este navegador (`STUDENT_QUERY_KEYS`), avisa si se cerró un
 * dispositivo viejo (el aviso sigue visible en la página siguiente) y va a «Mis planes».
 */
export function useRedeemCode() {
  const { access } = useContainer();
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: (input: RedeemInput) => redeemCode(access, input),
    onSuccess: ({ replacedOldestDevice }) => {
      for (const queryKey of STUDENT_QUERY_KEYS) queryClient.removeQueries({ queryKey });
      if (replacedOldestDevice) toast.info(REPLACED_DEVICE_NOTICE);
      router.push(STUDENT_HOME_PATH);
    },
  });
}
