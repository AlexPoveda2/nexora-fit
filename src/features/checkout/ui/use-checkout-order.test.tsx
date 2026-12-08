import { act, waitFor } from "@testing-library/react";

import { AppError } from "@/shared/domain/errors";
import {
  FakeCheckoutRepository,
  sampleApprovedOrder,
  samplePendingOrder,
} from "@/test/fakes/fake-checkout-repository";
import { renderHookWithContainer } from "@/test/render";

import { useCheckoutOrder } from "./use-checkout-order";

function renderUseCheckoutOrder(checkout: FakeCheckoutRepository) {
  return renderHookWithContainer(() => useCheckoutOrder(), { checkout });
}

/** Avanza el reloj falso y deja que TanStack Query resuelva lo que quedó pendiente. */
async function advance(ms: number) {
  await act(() => jest.advanceTimersByTimeAsync(ms));
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it("consulta cada 3 s mientras está pendiente y para al aprobarse", async () => {
  const checkout = new FakeCheckoutRepository({
    currentOrders: [samplePendingOrder, samplePendingOrder, sampleApprovedOrder],
  });
  const { result } = renderUseCheckoutOrder(checkout);

  await advance(0);
  expect(result.current.order?.status).toBe("pending");
  expect(checkout.currentOrderCalls).toBe(1);

  await advance(3_000);
  expect(checkout.currentOrderCalls).toBe(2);

  await advance(3_000);
  // TanStack Query entrega la respuesta en un tick posterior al de la consulta.
  await advance(100);
  expect(result.current.order?.status).toBe("approved");
  expect(checkout.currentOrderCalls).toBe(3);

  await advance(30_000);
  expect(checkout.currentOrderCalls).toBe(3);
});

it("a los 5 minutos deja de consultar y avisa que llegó al tope", async () => {
  const checkout = new FakeCheckoutRepository({ currentOrders: [samplePendingOrder] });
  const { result } = renderUseCheckoutOrder(checkout);

  await advance(5 * 60_000 - 1);
  expect(result.current.timedOut).toBe(false);
  const callsBeforeCap = checkout.currentOrderCalls;
  // Una al abrir y una cada 3 s; ninguna cae en el tope.
  expect(callsBeforeCap).toBe(100);

  await advance(1);
  expect(result.current.timedOut).toBe(true);
  expect(result.current.order?.status).toBe("pending");

  await advance(60_000);
  expect(checkout.currentOrderCalls).toBe(callsBeforeCap);
});

it("si se aprueba después del tope (al volver a la pestaña) ya no está en el tope", async () => {
  const checkout = new FakeCheckoutRepository({ currentOrders: [samplePendingOrder] });
  const { result } = renderUseCheckoutOrder(checkout);
  await advance(5 * 60_000);
  expect(result.current.timedOut).toBe(true);

  checkout.setCurrentOrders([sampleApprovedOrder]);
  await act(async () => {
    await result.current.refetch();
  });
  await advance(100);

  expect(result.current.order?.status).toBe("approved");
  expect(result.current.timedOut).toBe(false);
});

it("un error a mitad de la consulta no la corta: muestra la última respuesta y sigue", async () => {
  const networkError = new AppError("NETWORK_ERROR", 0);
  const checkout = new FakeCheckoutRepository({
    // La consulta de los 3 s falla y también su único reintento; la siguiente responde.
    currentOrders: [samplePendingOrder, networkError, networkError, sampleApprovedOrder],
  });
  const { result } = renderUseCheckoutOrder(checkout);

  await advance(5_000);
  await waitFor(() => expect(result.current.error).toBeInstanceOf(AppError));
  expect(result.current.order?.status).toBe("pending");

  await advance(5_000);
  await waitFor(() => expect(result.current.order?.status).toBe("approved"));
});

it("sin orden en este navegador no vuelve a consultar", async () => {
  const checkout = new FakeCheckoutRepository({ currentOrders: [null] });
  const { result } = renderUseCheckoutOrder(checkout);

  await advance(0);
  expect(result.current.isPending).toBe(false);
  expect(result.current.order).toBeNull();

  await advance(30_000);
  expect(checkout.currentOrderCalls).toBe(1);
});

it("si la primera consulta falla no sigue preguntando sola: la pantalla ofrece reintentar", async () => {
  const checkout = new FakeCheckoutRepository({
    errors: { getCurrentOrder: new AppError("NETWORK_ERROR", 0) },
  });
  const { result } = renderUseCheckoutOrder(checkout);

  // Las consultas reintentan una vez solas ante un error de red (core/providers.tsx).
  await advance(5_000);
  await waitFor(() => expect(result.current.error).toBeInstanceOf(AppError));
  const callsAfterError = checkout.currentOrderCalls;

  await advance(30_000);
  expect(checkout.currentOrderCalls).toBe(callsAfterError);
});
