import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeCheckoutRepository, sampleQuote } from "@/test/fakes/fake-checkout-repository";
import { renderWithContainer } from "@/test/render";

import { CheckoutView } from "./checkout-view";

it("muestra el resumen con el total de la API y el botón de pagar ese total", async () => {
  renderWithContainer(<CheckoutView productSlug="plan-boxeo" />);

  expect(await screen.findByText("Plan Boxeo")).toBeInTheDocument();
  expect(screen.getByText("Acceso por 1 año")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^Pagar \$\s160\.000$/ })).toBeInTheDocument();
});

it("muestra el crédito y su motivo cuando la API lo aplica", async () => {
  const checkout = new FakeCheckoutRepository({
    quotes: {
      "pack-completo": {
        ...sampleQuote,
        slug: "pack-completo",
        name: "Pack completo",
        includes: ["boxeo", "calistenia", "running", "gimnasio"],
        priceCop: 240000,
        creditCop: 160000,
        totalCop: 80000,
        creditReason: "Ya pagaste Boxeo",
      },
    },
  });
  renderWithContainer(<CheckoutView productSlug="pack-completo" />, { checkout });

  expect(await screen.findByText("Ya pagaste Boxeo")).toBeInTheDocument();
  expect(screen.getByText("Incluye Boxeo, Calistenia, Running, Gimnasio")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^Pagar \$\s80\.000$/ })).toBeInTheDocument();
});

it("explica que el producto no está a la venta y lleva a los planes", async () => {
  renderWithContainer(<CheckoutView productSlug="plan-que-no-existe" />);

  expect(
    await screen.findByText("Este producto no está disponible en este momento."),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ver planes" })).toHaveAttribute("href", "/#deportes");
  expect(screen.queryByRole("button", { name: /Pagar/ })).not.toBeInTheDocument();
});

it("con un error de red deja reintentar", async () => {
  const user = userEvent.setup();
  const checkout = new FakeCheckoutRepository({
    errors: { quote: new AppError("NETWORK_ERROR", 0) },
  });
  renderWithContainer(<CheckoutView productSlug="plan-boxeo" />, { checkout });

  // Las consultas reintentan una vez solas ante un error de red (core/providers.tsx).
  expect(
    await screen.findByText("Revisa tu conexión e intenta de nuevo.", {}, { timeout: 3000 }),
  ).toBeInTheDocument();
  const callsBefore = checkout.quoteCalls;
  await user.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(checkout.quoteCalls).toBeGreaterThan(callsBefore);
});

it("con sesión, el formulario arranca con el nombre y el correo del alumno", async () => {
  const checkout = new FakeCheckoutRepository({
    student: { name: "Laura Gómez", email: "laura@correo.com" },
  });
  renderWithContainer(<CheckoutView productSlug="plan-boxeo" />, { checkout });

  expect(await screen.findByLabelText("Correo")).toHaveValue("laura@correo.com");
  expect(screen.getByLabelText("Correo")).toHaveAttribute("readonly");
  expect(screen.getByLabelText("Nombre")).toHaveValue("Laura Gómez");
});

it("si no se pudo saber quién es el alumno, se compra como visitante", async () => {
  const checkout = new FakeCheckoutRepository({
    hasSession: true,
    errors: { sessionStudent: new AppError("RATE_LIMITED", 429) },
  });
  renderWithContainer(<CheckoutView productSlug="plan-boxeo" />, { checkout });

  expect(await screen.findByLabelText("Correo")).toHaveValue("");
  expect(screen.getByLabelText("Correo")).not.toHaveAttribute("readonly");
});

it("sin sesión no pide /me: el visitante no deja un 401 en la consola (#168)", async () => {
  const checkout = new FakeCheckoutRepository();
  renderWithContainer(<CheckoutView productSlug="plan-boxeo" />, { checkout });

  expect(await screen.findByLabelText("Correo")).toHaveValue("");
  expect(checkout.sessionStudentCalls).toBe(0);
});

it("con sesión, pide /me una vez para llenar el formulario", async () => {
  const checkout = new FakeCheckoutRepository({
    student: { name: "Laura Gómez", email: "laura@correo.com" },
  });
  renderWithContainer(<CheckoutView productSlug="plan-boxeo" />, { checkout });

  expect(await screen.findByLabelText("Correo")).toHaveValue("laura@correo.com");
  expect(checkout.sessionStudentCalls).toBe(1);
});
