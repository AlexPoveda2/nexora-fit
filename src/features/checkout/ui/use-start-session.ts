import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { useContainer } from "@/core/use-container";

/** Adonde lleva «Entrar a mi plan»: el área del alumno (planeación §5.3, paso 6). */
export const STUDENT_HOME_PATH = "/mis-planes";

/**
 * «Entrar a mi plan» (`POST /checkout/session`): abre la sesión con la orden que acaba de crear
 * la llave, sin escribir el código, y va a «Mis planes». Antes se sacan de la caché los datos
 * del alumno (`['overview']`, planeación front §6, y `['me']`): pueden ser de otra sesión en
 * este navegador. Se quitan y no solo se invalidan, porque aquí esas consultas no están montadas
 * e invalidarlas dejaría que /mis-planes mostrara los datos viejos mientras pide los nuevos.
 */
export function useStartSession() {
  const { checkout } = useContainer();
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: () => checkout.startSession(),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ["overview"] });
      queryClient.removeQueries({ queryKey: ["me"] });
      router.push(STUDENT_HOME_PATH);
    },
  });
}
