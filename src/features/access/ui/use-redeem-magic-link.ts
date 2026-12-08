import { useMutation } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";

import { redeemMagicLink } from "../application/use-cases/redeem-magic-link";
import { useEnterStudentArea } from "./use-enter-student-area";

/**
 * Entrar con el enlace del correo. Si entra, va a «Mis planes» reemplazando `/acceder?token=…`:
 * el token ya no sirve y no debe quedar en el historial.
 */
export function useRedeemMagicLink() {
  const { access } = useContainer();
  const enter = useEnterStudentArea();

  return useMutation({
    mutationFn: (token: string) => redeemMagicLink(access, token),
    onSuccess: (result) => enter(result, { replace: true }),
  });
}
