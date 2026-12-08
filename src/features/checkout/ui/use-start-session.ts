import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { useContainer } from "@/core/use-container";

/** Adonde lleva «Entrar a mi plan»: el área del alumno (planeación §5.3, paso 6). */
export const STUDENT_HOME_PATH = "/mis-planes";

/**
 * «Entrar a mi plan» (`POST /checkout/session`): abre la sesión con la orden que acaba de crear
 * la llave, sin escribir el código. Al entrar se invalidan los datos del alumno que pudieran
 * estar en caché de otra sesión (`['overview']`, planeación front §6, y `['me']`) y se va a
 * «Mis planes».
 */
export function useStartSession() {
  const { checkout } = useContainer();
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: () => checkout.startSession(),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["overview"] }),
        queryClient.invalidateQueries({ queryKey: ["me"] }),
      ]);
      router.push(STUDENT_HOME_PATH);
    },
  });
}
