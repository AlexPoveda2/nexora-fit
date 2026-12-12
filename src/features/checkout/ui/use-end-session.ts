import { useMutation } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";
import { hardNavigate } from "@/shared/lib/hard-navigation";

/**
 * «¿Comprar con otro correo? Cerrar sesión» (#194): la API revoca la sesión y borra la cookie, y se
 * recarga este mismo checkout como visitante. Navegación completa y sin dejar la página en el
 * historial, como el «Cerrar sesión» de «Mis planes»: no queda nada del alumno en memoria, la
 * cotización vuelve sin crédito y el correo queda libre.
 */
export function useEndSession() {
  const { checkout } = useContainer();

  return useMutation({
    mutationFn: () => checkout.endSession(),
    onSuccess: () =>
      hardNavigate(`${window.location.pathname}${window.location.search}`, { replace: true }),
  });
}
