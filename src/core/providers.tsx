"use client";

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { AppError } from "@/shared/domain/errors";
import { hardNavigate } from "@/shared/lib/hard-navigation";
import { isSessionEnded, loginPathFor } from "@/shared/lib/session-routes";

import { createContainer, type Container } from "./container";
import { ContainerContext } from "./use-container";

/**
 * Lleva al login de la página actual con una navegación completa: no queda estado en memoria.
 * Devuelve si navegó (en el servidor, o si ya está en el login, no hay a dónde ir).
 */
function goToLogin(): boolean {
  if (typeof window === "undefined") return false;
  const login = loginPathFor(window.location.pathname);
  if (window.location.pathname === login) return false;
  hardNavigate(login);
  return true;
}

/**
 * QueryClient de la app. 401 global (guía front §9.1, planeación front §6): si una query o una
 * mutación recibe el 401 `UNAUTHENTICATED` (la sesión se cerró, se revocó o venció el acceso al
 * plan), se limpia la caché y se va al login una sola vez. Las mutaciones nunca reintentan; las
 * queries reintentan una vez, salvo en errores 4xx (no tiene sentido repetir una petición mal
 * formada).
 */
export function createQueryClient(onSessionEnded: () => boolean = goToLogin): QueryClient {
  // Solo se marca si de verdad se navegó: si no (ya estaba en el login), el próximo 401 de una
  // sesión nueva en este mismo QueryClient tiene que volver a reaccionar.
  let leaving = false;
  function handleError(error: unknown) {
    if (!isSessionEnded(error) || leaving) return;
    queryClient.clear();
    leaving = onSessionEnded();
  }

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: (failureCount, error) => {
          if (error instanceof AppError && error.status >= 400 && error.status < 500) return false;
          return failureCount < 1;
        },
      },
      mutations: { retry: 0 },
    },
    queryCache: new QueryCache({ onError: handleError }),
    mutationCache: new MutationCache({ onError: handleError }),
  });
  return queryClient;
}

type ProvidersProps = {
  container?: Container;
  children: ReactNode;
};

// El container se crea en el cliente: trae instancias de Axios, que no pueden pasar de un
// server component a uno de cliente como prop (solo objetos planos cruzan esa frontera).
// Los tests pasan su propio container de fakes.
export function Providers({ container, children }: ProvidersProps) {
  const [queryClient] = useState(() => createQueryClient());
  const [ownContainer] = useState(() => container ?? createContainer());

  return (
    <QueryClientProvider client={queryClient}>
      <ContainerContext.Provider value={ownContainer}>{children}</ContainerContext.Provider>
    </QueryClientProvider>
  );
}
