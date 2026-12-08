import { useMutation, useQuery } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";
import { hardNavigate } from "@/shared/lib/hard-navigation";
import { ADMIN_LOGIN_PATH } from "@/shared/lib/session-routes";

/** El admin de la sesión (`GET /admin/me`). Un 401 lo resuelve el manejo global (→ login). */
export function useAdmin() {
  const { adminAuth } = useContainer();
  return useQuery({
    queryKey: ["admin", "me"],
    queryFn: () => adminAuth.me(),
    staleTime: 5 * 60_000,
  });
}

/**
 * «Cerrar sesión» del panel: la API revoca la sesión y borra `nxf_admin`. Navegación completa al
 * login sin dejar el panel en el historial: en un celular prestado no queda nada en memoria.
 */
export function useAdminLogout() {
  const { adminAuth } = useContainer();
  return useMutation({
    mutationFn: () => adminAuth.logout(),
    onSuccess: () => hardNavigate(ADMIN_LOGIN_PATH, { replace: true }),
  });
}
