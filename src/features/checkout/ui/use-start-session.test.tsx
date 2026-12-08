import { useQueryClient } from "@tanstack/react-query";
import { act } from "@testing-library/react";

import { FakeCheckoutRepository } from "@/test/fakes/fake-checkout-repository";
import { mockRouter } from "@/test/next-navigation";
import { renderHookWithContainer } from "@/test/render";

import { useStartSession } from "./use-start-session";

it("al entrar saca de la caché los datos del alumno de otra sesión y va a Mis planes", async () => {
  const checkout = new FakeCheckoutRepository();
  const { result } = renderHookWithContainer(
    () => ({ queryClient: useQueryClient(), startSession: useStartSession() }),
    { checkout },
  );
  // Datos del área del alumno en caché, sin consultas montadas (como en /pago/resultado).
  const { queryClient } = result.current;
  queryClient.setQueryData(["overview"], { plans: ["de otra persona"] });
  queryClient.setQueryData(["me"], { name: "Otra persona" });

  await act(() => result.current.startSession.mutateAsync());

  expect(checkout.sessionsStarted).toBe(1);
  expect(queryClient.getQueryData(["overview"])).toBeUndefined();
  expect(queryClient.getQueryData(["me"])).toBeUndefined();
  expect(mockRouter.push).toHaveBeenCalledWith("/mis-planes");
});

it("si no se pudo entrar, no toca la caché ni navega", async () => {
  const checkout = new FakeCheckoutRepository({
    errors: { startSession: new Error("falló") },
  });
  const { result } = renderHookWithContainer(
    () => ({ queryClient: useQueryClient(), startSession: useStartSession() }),
    { checkout },
  );
  result.current.queryClient.setQueryData(["me"], { name: "Laura" });

  await act(() => result.current.startSession.mutateAsync().catch(() => undefined));

  expect(result.current.queryClient.getQueryData(["me"])).toEqual({ name: "Laura" });
  expect(mockRouter.push).not.toHaveBeenCalled();
});
