import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { useContainer } from "@/core/use-container";
import { ADMIN_HOME_PATH, ADMIN_LOGIN_PATH } from "@/shared/lib/session-routes";
import { PLAYBACK_QUERY_KEY } from "@/shared/lib/student-session";

import { requestLogin, type RequestLoginInput } from "../application/use-cases/request-login";
import { verifyLink } from "../application/use-cases/verify-link";
import { verifyOtp, type VerifyOtpInput } from "../application/use-cases/verify-otp";

/** Paso 1: pedir el enlace al correo. */
export function useRequestLogin() {
  const { adminAuth } = useContainer();
  return useMutation({
    mutationFn: (input: RequestLoginInput) => requestLogin(adminAuth, input),
  });
}

/**
 * Paso 2: validar el enlace del correo. Si sirve, pasa al paso del código reemplazando
 * `?token=…` (ya gastado) por `?desafio=<id>`: así recargar la página (o que el celular la
 * descarte mientras se lee el correo) no pierde el login.
 */
export function useVerifyLink() {
  const { adminAuth } = useContainer();
  const router = useRouter();

  return useMutation({
    mutationFn: (token: string) => verifyLink(adminAuth, token),
    onSuccess: (challengeId) => {
      router.replace(`${ADMIN_LOGIN_PATH}?${new URLSearchParams({ desafio: challengeId })}`);
    },
  });
}

/**
 * Paso 3: entrar con el código. Si entra, saca de la caché lo del panel (puede ser de otra sesión
 * en este navegador) y va al inicio del panel sin dejar el enlace usado en el historial.
 */
export function useVerifyOtp() {
  const { adminAuth } = useContainer();
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: (input: VerifyOtpInput) => verifyOtp(adminAuth, input),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ["admin"] });
      // Las firmas de video traen la marca de agua de quien las pidió (la vista previa del panel
      // debe llevar el correo del admin, no el de un alumno o la muestra sin marca).
      queryClient.removeQueries({ queryKey: PLAYBACK_QUERY_KEY });
      router.replace(ADMIN_HOME_PATH);
    },
  });
}
