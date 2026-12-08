import { useMutation } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";

import { recoverAccess, type RecoverInput } from "../application/use-cases/recover-access";

/** «¿Perdiste tu código?»: pide a la API que envíe el código y el enlace al correo. */
export function useRecoverAccess() {
  const { access } = useContainer();
  return useMutation({ mutationFn: (input: RecoverInput) => recoverAccess(access, input) });
}
