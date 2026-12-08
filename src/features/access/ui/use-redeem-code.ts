import { useMutation } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";

import { redeemCode, type RedeemInput } from "../application/use-cases/redeem-code";
import { useEnterStudentArea } from "./use-enter-student-area";

/** Entrar con el código (guía front §3) y, si entra, ir a «Mis planes». */
export function useRedeemCode() {
  const { access } = useContainer();
  const enter = useEnterStudentArea();

  return useMutation({
    mutationFn: (input: RedeemInput) => redeemCode(access, input),
    onSuccess: (result) => enter(result),
  });
}
