import { act, screen } from "@testing-library/react";

import type { CurrentOrder } from "@/features/checkout/domain/order";
import { AppError } from "@/shared/domain/errors";
import {
  FakeCheckoutRepository,
  sampleApprovedOrder,
  samplePendingOrder,
} from "@/test/fakes/fake-checkout-repository";
import { renderWithContainer } from "@/test/render";

import { PaymentResult } from "./payment-result";

function renderResult(...currentOrders: (CurrentOrder | null | Error)[]) {
  const checkout = new FakeCheckoutRepository({ currentOrders });
  renderWithContainer(<PaymentResult />, { checkout });
  return checkout;
}

const withStatus = (status: CurrentOrder["status"]): CurrentOrder => ({
  ...samplePendingOrder,
  status,
});

describe("con el reloj falso", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("muestra que está confirmando y, al aprobarse, el código", async () => {
    renderResult(samplePendingOrder, sampleApprovedOrder);

    expect(
      await screen.findByRole("heading", { name: "Estamos confirmando tu pago…" }),
    ).toBeInTheDocument();

    await act(() => jest.advanceTimersByTimeAsync(3_100));

    expect(await screen.findByRole("heading", { name: "Pago aprobado" })).toBeInTheDocument();
    expect(screen.getByText("NXF-7KQ4-P9DM")).toBeInTheDocument();
    expect(screen.getByText("Ya tienes acceso a Plan Boxeo (Básico).")).toBeInTheDocument();
  });

  it("si a los 5 minutos sigue pendiente avisa que el código llega al correo", async () => {
    renderResult(samplePendingOrder);

    await act(() => jest.advanceTimersByTimeAsync(5 * 60_000));

    expect(
      screen.getByRole("heading", { name: "Tu pago se está confirmando" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Te enviaremos el código a tu correo apenas se apruebe."),
    ).toBeInTheDocument();
  });
});

it("con una llave que ya existía no muestra código: manda a entrar con el de siempre", async () => {
  renderResult({
    ...sampleApprovedOrder,
    result: { newKey: false, code: null, canStartSession: false },
  });

  expect(
    await screen.findByText(
      "Agregamos el plan a tu acceso. Usa tu código de siempre o revisa tu correo.",
    ),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Entrar con mi código" })).toHaveAttribute(
    "href",
    "/acceder",
  );
  expect(screen.queryByText("Tu código de acceso")).not.toBeInTheDocument();
});

it.each([
  [
    "sin el código (la API no pudo leerlo)",
    { newKey: true, code: null, canStartSession: true },
    "button",
    "Entrar a mi plan",
  ],
  ["sin datos de acceso", null, "link", "Entrar con mi código"],
] as const)(
  "aprobada %s: remite al correo de la compra y a entrar",
  async (_, result, role, name) => {
    renderResult({ ...sampleApprovedOrder, result });

    expect(
      await screen.findByText(
        "Ya tienes acceso a Plan Boxeo (Básico). Te enviamos tu código de acceso al correo de la compra.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Tu código de acceso")).not.toBeInTheDocument();
    expect(screen.queryByText(/código de siempre/)).not.toBeInTheDocument();
    expect(screen.getByRole(role, { name })).toBeInTheDocument();
  },
);

it.each([
  ["declined", "Tu pago fue rechazado"],
  ["expired", "Se acabó el tiempo para pagar"],
] as const)(
  "pago %s: lo dice y deja intentar de nuevo con el mismo producto y la misma duración",
  async (status, title) => {
    renderResult(withStatus(status));

    expect(await screen.findByRole("heading", { name: title })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Intentar de nuevo" })).toHaveAttribute(
      "href",
      "/checkout/plan-boxeo?meses=12&nivel=basico",
    );
  },
);

it("si el producto ya no existe, intentar de nuevo lleva a los planes", async () => {
  renderResult({ ...withStatus("declined"), product: { slug: "", name: "" } });

  expect(await screen.findByRole("link", { name: "Intentar de nuevo" })).toHaveAttribute(
    "href",
    "/#deportes",
  );
});

it("una compra anulada no ofrece pagar otra vez la misma orden", async () => {
  renderResult(withStatus("voided"));

  expect(await screen.findByRole("heading", { name: "Esta compra se anuló" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ver planes" })).toHaveAttribute("href", "/#deportes");
});

it("sin compra en este navegador remite al correo y a entrar con código", async () => {
  renderResult(null);

  expect(
    await screen.findByRole("heading", { name: "No encontramos tu pago" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Entrar con mi código" })).toHaveAttribute(
    "href",
    "/acceder",
  );
});

it("si la consulta falla deja reintentar", async () => {
  const checkout = renderResult(new AppError("NETWORK_ERROR", 0));

  // Las consultas reintentan una vez solas ante un error de red (core/providers.tsx).
  expect(
    await screen.findByText("Revisa tu conexión e intenta de nuevo.", {}, { timeout: 3000 }),
  ).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "No pudimos consultar tu pago" })).toBeInTheDocument();
  checkout.setCurrentOrders([sampleApprovedOrder]);
  await act(async () => screen.getByRole("button", { name: "Reintentar" }).click());

  expect(await screen.findByRole("heading", { name: "Pago aprobado" })).toBeInTheDocument();
});

it("anuncia el estado en una sola región viva, aparte del título", async () => {
  renderResult(withStatus("declined"));

  await screen.findByRole("heading", { name: "Tu pago fue rechazado" });
  const liveRegions = document.querySelectorAll("[aria-live]");
  expect(liveRegions).toHaveLength(1);
  expect(liveRegions[0]).toHaveTextContent("Tu pago fue rechazado");
});

it("renovó o mejoró con el correo de la sesión en esta pestaña: vuelve a sus planes", async () => {
  sessionStorage.setItem("nxf-compra-con-sesion", sampleApprovedOrder.reference);
  const checkout = new FakeCheckoutRepository({
    currentOrders: [
      { ...sampleApprovedOrder, result: { newKey: false, code: null, canStartSession: false } },
    ],
    student: { name: "Laura Gómez", email: "laura@correo.com" },
  });
  renderWithContainer(<PaymentResult />, { checkout });

  expect(await screen.findByText("Agregamos el plan a tu cuenta.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ir a mis planes" })).toHaveAttribute(
    "href",
    "/mis-planes",
  );
});
