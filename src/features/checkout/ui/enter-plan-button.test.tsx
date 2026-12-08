import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeCheckoutRepository, sampleApprovedOrder } from "@/test/fakes/fake-checkout-repository";
import { mockRouter } from "@/test/next-navigation";
import { renderWithContainer } from "@/test/render";

import { PaymentResult } from "./payment-result";

function renderApproved(checkout = new FakeCheckoutRepository()) {
  checkout.setCurrentOrders([sampleApprovedOrder]);
  renderWithContainer(<PaymentResult />, { checkout });
  return checkout;
}

it("«Entrar a mi plan» abre la sesión de la compra y lleva a Mis planes", async () => {
  const user = userEvent.setup();
  const checkout = renderApproved();

  await user.click(await screen.findByRole("button", { name: "Entrar a mi plan" }));

  expect(checkout.sessionsStarted).toBe(1);
  expect(mockRouter.push).toHaveBeenCalledWith("/mis-planes");
  // Mientras cambia de página no admite un segundo toque.
  expect(screen.getByRole("button", { name: "Entrando…" })).toBeDisabled();
});

it("si la API no deja abrir la sesión, lo dice y lleva a entrar con el código", async () => {
  const user = userEvent.setup();
  const checkout = renderApproved(
    new FakeCheckoutRepository({
      errors: { startSession: new AppError("CHECKOUT_SESSION_NOT_ALLOWED", 409) },
    }),
  );

  await user.click(await screen.findByRole("button", { name: "Entrar a mi plan" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "No pudimos abrir tu sesión desde aquí. Entra con tu código de acceso.",
  );
  expect(screen.getByRole("link", { name: "Entrar con mi código" })).toHaveAttribute(
    "href",
    "/acceder",
  );
  expect(checkout.sessionsStarted).toBe(0);
  expect(mockRouter.push).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Entrar a mi plan" })).toBeEnabled();
});

it("sin permiso para abrir la sesión no muestra el botón", async () => {
  const checkout = new FakeCheckoutRepository();
  checkout.setCurrentOrders([
    {
      ...sampleApprovedOrder,
      result: { newKey: true, code: "NXF-7KQ4-P9DM", canStartSession: false },
    },
  ]);
  renderWithContainer(<PaymentResult />, { checkout });

  expect(await screen.findByText("NXF-7KQ4-P9DM")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Entrar a mi plan" })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Entrar con mi código" })).toHaveAttribute(
    "href",
    "/acceder",
  );
});

it("con un error de red no ofrece otro camino: deja volver a intentar", async () => {
  const user = userEvent.setup();
  renderApproved(
    new FakeCheckoutRepository({ errors: { startSession: new AppError("NETWORK_ERROR", 0) } }),
  );

  await user.click(await screen.findByRole("button", { name: "Entrar a mi plan" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Revisa tu conexión e intenta de nuevo.",
  );
  expect(screen.queryByRole("link", { name: "Entrar con mi código" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Entrar a mi plan" })).toBeEnabled();
});
