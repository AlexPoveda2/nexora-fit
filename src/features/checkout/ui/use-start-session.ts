import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { useContainer } from "@/core/use-container";
import { STUDENT_HOME_PATH, STUDENT_QUERY_KEYS } from "@/shared/lib/student-session";

/**
 * «Entrar a mi plan» (`POST /checkout/session`): abre la sesión con la orden que acaba de crear
 * la llave, sin escribir el código, y va a «Mis planes». Antes saca de la caché los datos del
 * alumno, que pueden ser de otra sesión en este navegador (`STUDENT_QUERY_KEYS`).
 */
export function useStartSession() {
  const { checkout } = useContainer();
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: () => checkout.startSession(),
    onSuccess: () => {
      for (const queryKey of STUDENT_QUERY_KEYS) queryClient.removeQueries({ queryKey });
      router.push(STUDENT_HOME_PATH);
    },
  });
}
