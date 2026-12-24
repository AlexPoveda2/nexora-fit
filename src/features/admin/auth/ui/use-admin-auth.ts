import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback } from "react";

import { useContainer } from "@/core/use-container";
import { ADMIN_HOME_PATH, ADMIN_LOGIN_PATH } from "@/shared/lib/session-routes";
import { PLAYBACK_QUERY_KEY } from "@/shared/lib/student-session";

import type { LoginOutcome } from "../application/ports";
import { changePassword, type ChangePasswordInput } from "../application/use-cases/change-password";
import { login, type LoginInput } from "../application/use-cases/login";
import {
  requestPasswordLink,
  type RequestPasswordLinkInput,
} from "../application/use-cases/request-password-link";
import { resetPassword, type ResetPasswordInput } from "../application/use-cases/reset-password";
import { verifyOtp, type VerifyOtpInput } from "../application/use-cases/verify-otp";

/**
 * Al abrir una sesión: saca de la caché lo del panel (puede ser de otra sesión en este navegador)
 * y va al inicio sin dejar el formulario en el historial.
 */
function useEnterPanel() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useCallback(() => {
    queryClient.removeQueries({ queryKey: ["admin"] });
    // Las firmas de video traen la marca de agua de quien las pidió (la vista previa del panel
    // debe llevar el correo del admin, no el de un alumno o la muestra sin marca).
    queryClient.removeQueries({ queryKey: PLAYBACK_QUERY_KEY });
    router.replace(ADMIN_HOME_PATH);
  }, [queryClient, router]);
}

/**
 * Correo y contraseña. Si el dispositivo ya se verificó este mes, entra al panel; si no, pasa al
 * paso del código con `?desafio=<id>`: así recargar la página (o que el celular la descarte
 * mientras se lee el correo) no pierde el login.
 */
export function useLogin() {
  const { adminAuth } = useContainer();
  const router = useRouter();
  const enterPanel = useEnterPanel();

  return useMutation({
    mutationFn: (input: LoginInput) => login(adminAuth, input),
    onSuccess: (outcome: LoginOutcome) => {
      if (outcome.status === "signed_in") {
        enterPanel();
        return;
      }
      router.replace(
        `${ADMIN_LOGIN_PATH}?${new URLSearchParams({ desafio: outcome.challengeId })}`,
      );
    },
  });
}

/** El código del mes: con el correcto entra al panel. */
export function useVerifyOtp() {
  const { adminAuth } = useContainer();
  const enterPanel = useEnterPanel();

  return useMutation({
    mutationFn: (input: VerifyOtpInput) => verifyOtp(adminAuth, input),
    onSuccess: enterPanel,
  });
}

/** «¿Olvidaste tu contraseña?» (también la primera vez): pedir el enlace al correo. */
export function useRequestPasswordLink() {
  const { adminAuth } = useContainer();
  return useMutation({
    mutationFn: (input: RequestPasswordLinkInput) => requestPasswordLink(adminAuth, input),
  });
}

/** Guardar la contraseña con el enlace del correo: la API abre la sesión y se entra al panel. */
export function useResetPassword() {
  const { adminAuth } = useContainer();
  const enterPanel = useEnterPanel();

  return useMutation({
    mutationFn: (input: ResetPasswordInput) => resetPassword(adminAuth, input),
    onSuccess: enterPanel,
  });
}

/** Cambiar la contraseña desde el panel. La sesión actual sigue abierta. */
export function useChangePassword() {
  const { adminAuth } = useContainer();
  return useMutation({
    mutationFn: (input: ChangePasswordInput) => changePassword(adminAuth, input),
  });
}
