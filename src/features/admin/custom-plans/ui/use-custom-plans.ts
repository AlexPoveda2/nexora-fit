import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";
import { AppError } from "@/shared/domain/errors";

import { createCustomPlan } from "../application/use-cases/create-custom-plan";
import { renewPaymentLink } from "../application/use-cases/renew-payment-link";
import { rejectedField, type CustomPlan, type NewCustomPlan } from "../domain/custom-plan";

export const CUSTOM_PLANS_KEY = ["admin", "custom-plans"] as const;
const LIST_KEY = [...CUSTOM_PLANS_KEY, "list"] as const;
const STUDENTS_KEY = [...CUSTOM_PLANS_KEY, "students"] as const;
export const customPlanKey = (id: string) => [...CUSTOM_PLANS_KEY, "plan", id] as const;
/** La lista de planes del editor (`plans-editor`) también trae los personalizados. */
const ADMIN_PLANS_KEY = ["admin", "plans"] as const;

/** Desde 2 letras: con menos, la búsqueda trae a cualquiera. */
export const MIN_STUDENT_QUERY = 2;

/** Resultados del buscador de alumnos; mientras llega la búsqueda nueva se ven los anteriores. */
export function useStudentSearch(q: string) {
  const { customPlans } = useContainer();
  const text = q.trim();
  return useQuery({
    // El texto puede ser un código de acceso: vive en la caché del navegador, no en la URL.
    queryKey: [...STUDENTS_KEY, text] as const,
    queryFn: () => customPlans.searchStudents(text),
    enabled: text.length >= MIN_STUDENT_QUERY,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}

/** `/admin/personalizados`: lista corta sin paginar, como las demás del panel (30 s). */
export function useCustomPlans() {
  const { customPlans } = useContainer();
  return useQuery({ queryKey: LIST_KEY, queryFn: () => customPlans.list(), staleTime: 30_000 });
}

/** Un plan; el estado del pago cambia solo (webhook), así que se vuelve a pedir al volver. */
export function useCustomPlan(id: string) {
  const { customPlans } = useContainer();
  return useQuery({
    queryKey: customPlanKey(id),
    queryFn: () => customPlans.get(id),
    staleTime: 30_000,
  });
}

/** El plan llegó de la API: se guarda en su detalle y las listas se vuelven a pedir. */
function storePlan(queryClient: QueryClient, plan: CustomPlan) {
  queryClient.setQueryData(customPlanKey(plan.id), plan);
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: LIST_KEY }),
    queryClient.invalidateQueries({ queryKey: ADMIN_PLANS_KEY }),
  ]);
}

/**
 * Crear el plan y su link de pago. El detalle queda listo para abrirlo sin esperar y las listas de
 * planes se vuelven a pedir. Si el alumno ya no existe, el buscador olvida lo que tenía guardado.
 */
export function useCreateCustomPlan() {
  const { customPlans } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NewCustomPlan) => createCustomPlan(customPlans, input),
    onSuccess: (plan) => storePlan(queryClient, plan),
    onError: (error) => {
      if (rejectedField(error) === "keyId") queryClient.removeQueries({ queryKey: STUDENTS_KEY });
    },
  });
}

/**
 * «Generar nuevo link». Si la API no lo permite (409), el plan cambió desde que se pidió (lo pagaron
 * o ya hay otro link): se vuelve a pedir para mostrar su estado real.
 */
export function useRenewPaymentLink(planId: string) {
  const { customPlans } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => renewPaymentLink(customPlans, planId),
    onSuccess: (plan) => storePlan(queryClient, plan),
    onError: (error) => {
      // Cualquier 409 de este código, aunque el motivo sea nuevo para el front.
      if (error instanceof AppError && error.code === "PAYMENT_LINK_NOT_RENEWABLE") {
        void queryClient.invalidateQueries({ queryKey: customPlanKey(planId) });
        void queryClient.invalidateQueries({ queryKey: LIST_KEY });
      }
    },
  });
}
