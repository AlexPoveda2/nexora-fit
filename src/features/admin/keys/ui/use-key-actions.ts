import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";
import { AppError } from "@/shared/domain/errors";

import { extendEntitlement } from "../application/use-cases/extend-entitlement";
import { grantCourtesy } from "../application/use-cases/grant-courtesy";
import { updateContact } from "../application/use-cases/update-contact";
import type { KeyDetail, KeyEntitlement, KeySummary } from "../domain/key";
import type { ContactForm, CourtesyInput } from "../domain/key-actions";

import { keyKey } from "./use-keys";

// Acciones de soporte (TF-58). Ninguna reintenta sola (cada clic puede mandar un correo o cambiar
// el código) y, mientras esperan, la UI no deja repetirlas.

/** Todo el panel menos la sesión (`me`) y, si se indica, el detalle que ya quedó al día. */
function invalidatePanel(queryClient: QueryClient, exceptKeyId?: string) {
  void queryClient.invalidateQueries({
    queryKey: ["admin"],
    predicate: ({ queryKey }) =>
      queryKey[1] !== "me" &&
      !(exceptKeyId !== undefined && queryKey[1] === "keys" && queryKey[3] === exceptKeyId),
  });
}

/** El alumno cambió en otra parte (un acceso ya revocado, algo que ya no existe): se vuelve a pedir. */
const isStale = (error: unknown) =>
  error instanceof AppError && (error.code === "ENTITLEMENT_REVOKED" || error.code === "NOT_FOUND");

/**
 * Antes de enviar se cancela una lectura del detalle en curso (su respuesta vieja pisaría la
 * nueva). Al terminar, `apply` deja el detalle al día y se marca viejo el resto del panel.
 */
function useKeyMutation<TInput, TResult>(
  keyId: string,
  mutationFn: (input: TInput) => Promise<TResult>,
  apply: (queryClient: QueryClient, result: TResult) => void,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    // La respuesta puede traer el detalle con el cuestionario (datos de salud): no se guarda en
    // la caché de mutaciones después de terminar; el detalle ya quedó en su consulta.
    gcTime: 0,
    onMutate: () => queryClient.cancelQueries({ queryKey: keyKey(keyId) }),
    onSuccess: (result) => apply(queryClient, result),
    onError: (error) => {
      if (isStale(error)) invalidatePanel(queryClient);
    },
  });
}

/** La respuesta trae el detalle completo: reemplaza al de la caché. */
const applyDetail = (queryClient: QueryClient, detail: KeyDetail) => {
  queryClient.setQueryData(keyKey(detail.id), detail);
  invalidatePanel(queryClient, detail.id);
};

/** La respuesta no trae el detalle (sesiones, código): se vuelve a pedir todo. */
const refetchAll = (queryClient: QueryClient) => invalidatePanel(queryClient);

export function useUpdateContact(current: KeySummary) {
  const { keys } = useContainer();
  return useKeyMutation(
    current.id,
    (form: ContactForm) => updateContact(keys, current, form),
    (queryClient, summary) => {
      if (!summary) return;
      queryClient.setQueryData<KeyDetail>(keyKey(summary.id), (old) =>
        old ? { ...old, ...summary } : old,
      );
      invalidatePanel(queryClient, summary.id);
    },
  );
}

export function useResendCode(keyId: string) {
  const { keys } = useContainer();
  return useMutation({ mutationFn: () => keys.resendCode(keyId) });
}

export function useRegenerateCode(keyId: string) {
  const { keys } = useContainer();
  return useKeyMutation(keyId, () => keys.regenerateCode(keyId), refetchAll);
}

/** Sin `sessionId` cierra todas. */
export function useCloseSessions(keyId: string) {
  const { keys } = useContainer();
  return useKeyMutation(
    keyId,
    (sessionId: string | undefined) => keys.closeSessions(keyId, sessionId),
    refetchAll,
  );
}

export function useGrantCourtesy(keyId: string) {
  const { keys } = useContainer();
  return useKeyMutation(
    keyId,
    (input: CourtesyInput) => grantCourtesy(keys, keyId, input),
    applyDetail,
  );
}

export function useExtendEntitlement(keyId: string) {
  const { keys } = useContainer();
  return useKeyMutation(
    keyId,
    (input: { entitlement: KeyEntitlement; until: string; now: Date }) =>
      extendEntitlement(keys, input),
    applyDetail,
  );
}

export function useRevokeEntitlement(keyId: string) {
  const { keys } = useContainer();
  return useKeyMutation(
    keyId,
    (entitlementId: string) => keys.updateEntitlement(entitlementId, { revoked: true }),
    applyDetail,
  );
}

/**
 * Los planes para la cortesía (5 min). Bajo `['admin', 'plans']`: crear un plan personalizado ya
 * marca vieja esa clave, y el plan nuevo sale en la lista. Solo se piden al abrir el diálogo.
 */
export function useCourtesyPlans(enabled: boolean) {
  const { keys } = useContainer();
  return useQuery({
    queryKey: ["admin", "plans", "courtesy-options"],
    queryFn: () => keys.plans(),
    staleTime: 5 * 60_000,
    enabled,
  });
}
