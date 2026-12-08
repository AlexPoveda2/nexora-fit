import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { toast } from "sonner";

import { STUDENT_HOME_PATH, STUDENT_QUERY_KEYS } from "@/shared/lib/student-session";

import type { RedeemResult } from "../application/ports";

/** Aviso cuando entrar cerró la sesión más antigua (límite de 3 dispositivos, planeación §5.5). */
export const REPLACED_DEVICE_NOTICE =
  "Cerramos tu sesión en el dispositivo más antiguo: tu código funciona en máximo 3.";

/**
 * Lo que pasa al abrir la sesión del alumno, con el código o con el enlace del correo: saca de la
 * caché los datos del alumno, que pueden ser de otra sesión en este navegador
 * (`STUDENT_QUERY_KEYS`), avisa si se cerró un dispositivo viejo (el aviso sigue visible en la
 * página siguiente) y va a «Mis planes». Con `replace` la página actual sale del historial.
 */
export function useEnterStudentArea() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useCallback(
    ({ replacedOldestDevice }: RedeemResult, { replace = false }: { replace?: boolean } = {}) => {
      for (const queryKey of STUDENT_QUERY_KEYS) queryClient.removeQueries({ queryKey });
      if (replacedOldestDevice) toast.info(REPLACED_DEVICE_NOTICE);
      if (replace) router.replace(STUDENT_HOME_PATH);
      else router.push(STUDENT_HOME_PATH);
    },
    [queryClient, router],
  );
}
