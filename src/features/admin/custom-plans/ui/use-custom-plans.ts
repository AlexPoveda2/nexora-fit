import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";

import { createCustomPlan } from "../application/use-cases/create-custom-plan";
import type { NewCustomPlan } from "../domain/custom-plan";

export const CUSTOM_PLANS_KEY = ["admin", "custom-plans"] as const;

/** Desde 2 letras: con menos, la búsqueda trae a cualquiera. */
export const MIN_STUDENT_QUERY = 2;

/** Resultados del buscador de alumnos; mientras llega la búsqueda nueva se ven los anteriores. */
export function useStudentSearch(q: string) {
  const { customPlans } = useContainer();
  const text = q.trim();
  return useQuery({
    // El texto puede ser un código de acceso: vive en la caché del navegador, no en la URL.
    queryKey: [...CUSTOM_PLANS_KEY, "students", text] as const,
    queryFn: () => customPlans.searchStudents(text),
    enabled: text.length >= MIN_STUDENT_QUERY,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}

/** Crear el plan y su link de pago. Las listas de planes personalizados se vuelven a pedir. */
export function useCreateCustomPlan() {
  const { customPlans } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NewCustomPlan) => createCustomPlan(customPlans, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CUSTOM_PLANS_KEY }),
  });
}
