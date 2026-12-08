import { useQuery } from "@tanstack/react-query";
import { act, waitFor } from "@testing-library/react";

import { FakeCheckoutRepository } from "@/test/fakes/fake-checkout-repository";
import { mockRouter } from "@/test/next-navigation";
import { renderHookWithContainer } from "@/test/render";

import { useStartSession } from "./use-start-session";

it("al entrar invalida los datos del alumno en caché y va a Mis planes", async () => {
  const checkout = new FakeCheckoutRepository();
  const fetches = { overview: 0, me: 0 };
  const { result } = renderHookWithContainer(
    () => {
      // Consultas del área del alumno ya en caché (de otra sesión en este navegador).
      useQuery({ queryKey: ["overview"], queryFn: () => ++fetches.overview, staleTime: Infinity });
      useQuery({ queryKey: ["me"], queryFn: () => ++fetches.me, staleTime: Infinity });
      return useStartSession();
    },
    { checkout },
  );
  await waitFor(() => expect(fetches).toEqual({ overview: 1, me: 1 }));

  await act(() => result.current.mutateAsync());

  expect(checkout.sessionsStarted).toBe(1);
  expect(fetches).toEqual({ overview: 2, me: 2 });
  expect(mockRouter.push).toHaveBeenCalledWith("/mis-planes");
});
