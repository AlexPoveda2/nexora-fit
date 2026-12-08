import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { useContainer } from "@/core/use-container";
import { STUDENT_LOGIN_PATH } from "@/shared/lib/session-routes";

/**
 * «Cerrar sesión»: la API revoca la sesión y borra la cookie. Se vacía toda la caché (en un
 * celular compartido no debe quedar nada del alumno) y se va a `/acceder` sin dejar la página
 * actual en el historial.
 */
export function useLogout() {
  const { access } = useContainer();
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: () => access.logout(),
    onSuccess: () => {
      queryClient.clear();
      router.replace(STUDENT_LOGIN_PATH);
    },
  });
}

/** «Cerrar sesión en otros dispositivos»: esta sesión sigue abierta. */
export function useRevokeOtherSessions() {
  const { access } = useContainer();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => access.revokeOthers(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["me"] }),
  });
}
