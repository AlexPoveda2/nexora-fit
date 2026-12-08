import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";
import { hardNavigate } from "@/shared/lib/hard-navigation";
import { STUDENT_LOGIN_PATH } from "@/shared/lib/session-routes";

/**
 * «Cerrar sesión»: la API revoca la sesión y borra la cookie. Se va a `/acceder` con una
 * navegación completa y sin dejar la página actual en el historial: en un celular compartido no
 * queda nada del alumno en memoria (ni la caché de TanStack Query ni el Router Cache de Next), y
 * «Atrás» no muestra el área del alumno.
 */
export function useLogout() {
  const { access } = useContainer();

  return useMutation({
    mutationFn: () => access.logout(),
    onSuccess: () => hardNavigate(STUDENT_LOGIN_PATH, { replace: true }),
  });
}

/** «Cerrar sesión en otros dispositivos»: esta sesión sigue abierta. */
export function useRevokeOtherSessions() {
  const { access } = useContainer();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => access.revokeOthers(),
    // Sin esperar la recarga de /me (no cambia): el diálogo se cierra apenas responde la API.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });
}
