import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

import { AppError } from "@/shared/domain/errors";
import { hardNavigate } from "@/shared/lib/hard-navigation";
import { FakeCaptchaProvider, FAKE_CAPTCHA_TOKEN } from "@/test/fakes/fake-captcha-provider";
import {
  FakeCheckoutRepository,
  sampleCreatedOrder,
  samplePendingOrder,
  samplePendingOrderWithWidget,
} from "@/test/fakes/fake-checkout-repository";
import { FakePaymentWidget } from "@/test/fakes/fake-payment-widget";
import { mockRouter } from "@/test/next-navigation";
import { renderWithContainer } from "@/test/render";

import { CheckoutForm } from "./checkout-form";

jest.mock("@/shared/lib/hard-navigation", () => ({ hardNavigate: jest.fn() }));
const navigate = jest.mocked(hardNavigate);
beforeEach(() => navigate.mockReset());

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Nombre"), "Laura Gómez");
  await user.type(screen.getByLabelText("Correo"), "laura@correo.com");
  await user.type(screen.getByLabelText("WhatsApp (opcional)"), "300 123 4567");
  await user.click(screen.getByRole("checkbox"));
}

function renderForm(fakes: Parameters<typeof renderWithContainer>[1] = {}) {
  return renderWithContainer(
    <CheckoutForm
      productSlug="plan-boxeo"
      level="basic"
      months={12}
      accessDays={365}
      totalCop={160000}
    />,
    fakes,
  );
}

it("con los datos completos crea la orden con el token del captcha y abre el Widget", async () => {
  const user = userEvent.setup();
  const checkout = new FakeCheckoutRepository();
  const paymentWidget = new FakePaymentWidget();
  renderForm({ checkout, paymentWidget });

  await fillValidForm(user);
  await user.click(screen.getByRole("button", { name: /^Pagar \$\s160\.000$/ }));

  await waitFor(() => expect(paymentWidget.opened).toEqual([sampleCreatedOrder.payment]));
  expect(checkout.orders).toEqual([
    {
      productSlug: "plan-boxeo",
      months: 12,
      level: "basic",
      name: "Laura Gómez",
      email: "laura@correo.com",
      whatsapp: "+573001234567",
      acceptedTermsVersion: "2026-10",
      captchaToken: FAKE_CAPTCHA_TOKEN,
    },
  ]);
  expect(await screen.findByText(/Abrimos la ventana de pago de Wompi/)).toBeInTheDocument();
});

it("al terminar el pago en el Widget lleva a /pago/resultado", async () => {
  const user = userEvent.setup();
  const paymentWidget = new FakePaymentWidget();
  renderForm({ paymentWidget });

  await fillValidForm(user);
  await user.click(screen.getByRole("button", { name: /Pagar/ }));
  await waitFor(() => expect(paymentWidget.opened).toHaveLength(1));
  paymentWidget.finish();

  expect(mockRouter.push).toHaveBeenCalledWith("/pago/resultado");
});

it("valida al enviar, marca los campos y lleva el foco al primero con error", async () => {
  const user = userEvent.setup();
  const checkout = new FakeCheckoutRepository();
  renderForm({ checkout });

  await user.type(screen.getByLabelText("WhatsApp (opcional)"), "12");
  await user.click(screen.getByRole("button", { name: /Pagar/ }));

  const alerts = await screen.findAllByRole("alert");
  expect(alerts.map((alert) => alert.textContent)).toEqual([
    "Escribe tu nombre.",
    "Escribe tu correo: ahí te llega el código de acceso.",
    "Escribe un celular de Colombia (por ejemplo 300 123 4567) o déjalo vacío.",
    "Acepta los términos para continuar.",
  ]);
  expect(screen.getByLabelText("Nombre")).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByLabelText("Nombre")).toHaveFocus();
  expect(checkout.orders).toEqual([]);
});

it("no envía sin token del captcha y lo explica junto al captcha", async () => {
  const user = userEvent.setup();
  const checkout = new FakeCheckoutRepository();
  renderForm({ checkout, captcha: new FakeCaptchaProvider("error") });

  await fillValidForm(user);
  await user.click(screen.getByRole("button", { name: /Pagar/ }));

  expect(
    await screen.findByText("Completa la verificación de seguridad para continuar."),
  ).toBeInTheDocument();
  expect(checkout.orders).toEqual([]);
});

it("si la API rechaza la orden muestra el motivo, conserva lo escrito y pide un captcha nuevo", async () => {
  const user = userEvent.setup();
  const captcha = new FakeCaptchaProvider();
  const paymentWidget = new FakePaymentWidget();
  renderForm({
    captcha,
    paymentWidget,
    checkout: new FakeCheckoutRepository({
      errors: { createOrder: new AppError("PRODUCT_UNAVAILABLE", 409) },
    }),
  });

  await fillValidForm(user);
  await user.click(screen.getByRole("button", { name: /Pagar/ }));

  expect(
    await screen.findByText("Este producto no está disponible en este momento."),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Nombre")).toHaveValue("Laura Gómez");
  expect(paymentWidget.opened).toEqual([]);
  await waitFor(() => expect(captcha.renders).toHaveLength(2));
});

it("explica que no se pudo abrir el pago si el Widget no cargó", async () => {
  const user = userEvent.setup();
  renderForm({
    paymentWidget: new FakePaymentWidget(new AppError("PAYMENT_WIDGET_UNAVAILABLE", 0)),
  });

  await fillValidForm(user);
  await user.click(screen.getByRole("button", { name: /Pagar/ }));

  expect(
    await screen.findByText("No pudimos abrir el pago. Revisa tu conexión e intenta de nuevo."),
  ).toBeInTheDocument();
});

it("los enlaces legales abren en otra pestaña", () => {
  renderForm();

  for (const name of ["términos", "aviso de salud", "tratamiento de mis datos"]) {
    const link = screen.getByRole("link", { name });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
});

it("el error de los términos se va en cuanto se marca la casilla", async () => {
  const user = userEvent.setup();
  renderForm();

  await user.click(screen.getByRole("button", { name: /Pagar/ }));
  expect(await screen.findByText("Acepta los términos para continuar.")).toBeInTheDocument();
  await user.click(screen.getByRole("checkbox"));

  await waitFor(() =>
    expect(screen.queryByText("Acepta los términos para continuar.")).not.toBeInTheDocument(),
  );
});

it("tras un intento, el error del WhatsApp se va al corregirlo, antes de tocar «Pagar» (#127)", async () => {
  const user = userEvent.setup();
  const checkout = new FakeCheckoutRepository();
  renderForm({ checkout });
  const whatsappError = "Escribe un celular de Colombia (por ejemplo 300 123 4567) o déjalo vacío.";

  await user.type(screen.getByLabelText("Nombre"), "Laura Gómez");
  await user.type(screen.getByLabelText("Correo"), "laura@correo.com");
  await user.click(screen.getByRole("checkbox"));
  await user.type(screen.getByLabelText("WhatsApp (opcional)"), "123");
  await user.click(screen.getByRole("button", { name: /Pagar/ }));
  expect(await screen.findByText(whatsappError)).toBeInTheDocument();
  const whatsapp = screen.getByLabelText("WhatsApp (opcional)");
  await user.clear(whatsapp);
  await user.type(whatsapp, "300 123 4567");

  // El error se va con el foco todavía en el campo: al tocar «Pagar» nada se mueve.
  expect(whatsapp).toHaveFocus();
  await waitFor(() => expect(screen.queryByText(whatsappError)).not.toBeInTheDocument());
  await user.click(screen.getByRole("button", { name: /Pagar/ }));

  await waitFor(() => expect(checkout.orders).toHaveLength(1));
});

it("un doble toque en «Pagar» crea una sola orden", async () => {
  const user = userEvent.setup();
  const checkout = new FakeCheckoutRepository();
  renderForm({ checkout });

  await fillValidForm(user);
  await user.dblClick(screen.getByRole("button", { name: /Pagar/ }));

  await waitFor(() => expect(checkout.orders).toHaveLength(1));
});

it("si se cierra el Widget sin pagar, «Pagar» con los mismos datos reabre la misma orden", async () => {
  const user = userEvent.setup();
  const createdOrder = {
    ...sampleCreatedOrder,
    payment: { ...sampleCreatedOrder.payment, expirationTime: "2099-01-01T00:00:00.000Z" },
  };
  const checkout = new FakeCheckoutRepository({
    createdOrder,
    currentOrders: [samplePendingOrder],
  });
  const paymentWidget = new FakePaymentWidget();
  renderForm({ checkout, paymentWidget });

  await fillValidForm(user);
  await user.click(screen.getByRole("button", { name: /Pagar/ }));
  await waitFor(() => expect(paymentWidget.opened).toHaveLength(1));
  await user.click(screen.getByRole("button", { name: /Pagar/ }));

  await waitFor(() => expect(paymentWidget.opened).toHaveLength(2));
  expect(checkout.orders).toHaveLength(1);

  // Con otro correo es otra compra: se crea otra orden.
  await user.clear(screen.getByLabelText("Correo"));
  await user.type(screen.getByLabelText("Correo"), "otra@correo.com");
  await user.click(screen.getByRole("button", { name: /Pagar/ }));
  await waitFor(() => expect(checkout.orders).toHaveLength(2));
});

it("con sesión, llena nombre y correo y deja el correo fijo", async () => {
  renderWithContainer(
    <CheckoutForm
      productSlug="pack-completo"
      level="basic"
      months={12}
      accessDays={365}
      totalCop={80000}
      student={{ name: "Laura Gómez", email: "laura@correo.com" }}
      hasCredit
    />,
  );

  expect(screen.getByLabelText("Nombre")).toHaveValue("Laura Gómez");
  const email = screen.getByLabelText("Correo");
  expect(email).toHaveValue("laura@correo.com");
  expect(email).toHaveAttribute("readonly");
  expect(email).toHaveAccessibleDescription(
    "Es el correo de tu cuenta: la compra se suma a tus planes y se descuenta lo que ya pagaste.",
  );
});

describe("con sesión, «¿Comprar con otro correo?» (#194)", () => {
  const laura = { name: "Laura Gómez", email: "laura@correo.com" };

  afterEach(() => {
    window.history.replaceState(null, "", "/");
    jest.restoreAllMocks();
  });

  function renderWithSession({
    hasCredit = false,
    checkout = new FakeCheckoutRepository({ student: laura }),
  } = {}) {
    renderWithContainer(
      <CheckoutForm
        productSlug="pack-completo"
        level="basic"
        months={12}
        accessDays={365}
        totalCop={80000}
        student={laura}
        hasCredit={hasCredit}
      />,
      { checkout },
    );
    return { checkout, user: userEvent.setup() };
  }

  it("sin sesión no aparece", () => {
    renderForm();

    expect(screen.queryByText(/Comprar con otro correo/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cerrar sesión" })).not.toBeInTheDocument();
  });

  it("cierra la sesión y recarga este checkout sin dejarlo en el historial", async () => {
    window.history.replaceState(null, "", "/checkout/pack-completo?origen=mis-planes");
    const { checkout, user } = renderWithSession();

    await user.click(screen.getByRole("button", { name: "Cerrar sesión" }));

    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith("/checkout/pack-completo?origen=mis-planes", {
        replace: true,
      }),
    );
    expect(checkout.sessionsEnded).toBe(1);
    expect(screen.getByRole("button", { name: "Cerrando sesión…" })).toBeDisabled();
  });

  it("mientras cierra la sesión no deja pagar", async () => {
    const { user } = renderWithSession();

    await user.click(screen.getByRole("button", { name: "Cerrar sesión" }));

    expect(await screen.findByRole("button", { name: "Cerrando sesión…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^Pagar/ })).toBeDisabled();
  });

  it("mientras se abre el pago no deja cerrar la sesión", async () => {
    const paymentWidget = new FakePaymentWidget();
    const opening = new Promise<void>(() => {});
    jest.spyOn(paymentWidget, "open").mockReturnValue(opening);
    const checkout = new FakeCheckoutRepository({ student: laura });
    renderWithContainer(
      <CheckoutForm
        productSlug="pack-completo"
        level="basic"
        months={12}
        accessDays={365}
        totalCop={80000}
        student={laura}
        hasCredit
      />,
      { checkout, paymentWidget, captcha: new FakeCaptchaProvider() },
    );
    const user = userEvent.setup();

    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: /^Pagar/ }));

    expect(await screen.findByRole("button", { name: "Abriendo el pago…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cerrar sesión" })).toBeDisabled();
    expect(checkout.sessionsEnded).toBe(0);
  });

  it("solo con crédito avisa que sin la sesión no se descuenta lo ya pagado", () => {
    renderWithSession({ hasCredit: true });

    expect(screen.getByText(/Sin tu sesión no se descuenta lo ya pagado/)).toBeInTheDocument();
  });

  it("sin crédito no habla de descuentos", () => {
    renderWithSession();

    expect(screen.queryByText(/no se descuenta/)).not.toBeInTheDocument();
  });

  it("si no se pudo cerrar la sesión, lo avisa y deja el formulario como estaba", async () => {
    const error = jest.spyOn(toast, "error");
    const checkout = new FakeCheckoutRepository({
      student: laura,
      errors: { endSession: new AppError("NETWORK_ERROR", 0) },
    });
    const { user } = renderWithSession({ checkout });

    await user.click(screen.getByRole("button", { name: "Cerrar sesión" }));

    await waitFor(() => expect(error).toHaveBeenCalled());
    expect(navigate).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Cerrar sesión" })).toBeEnabled();
    expect(screen.getByLabelText("Correo")).toHaveAttribute("readonly");
  });
});

describe("tras recargar, con una orden pendiente de este navegador (#168)", () => {
  // La orden de la cookie nxf_checkout, con su Widget vigente.
  const pending = {
    ...samplePendingOrderWithWidget,
    payment: {
      ...sampleCreatedOrder.payment,
      expirationTime: "2099-01-01T00:00:00.000Z",
    },
  };

  it("no reabre nada al cargar: solo al pulsar «Pagar»", async () => {
    const checkout = new FakeCheckoutRepository({ currentOrders: [pending] });
    const paymentWidget = new FakePaymentWidget();
    renderForm({ checkout, paymentWidget });

    expect(await screen.findByRole("button", { name: /Pagar/ })).toBeEnabled();
    expect(checkout.currentOrderCalls).toBe(0);
    expect(paymentWidget.opened).toEqual([]);
  });

  it("«Pagar» con el mismo correo reabre su Widget sin crear otra orden ni pedir captcha", async () => {
    const user = userEvent.setup();
    const checkout = new FakeCheckoutRepository({ currentOrders: [pending] });
    const paymentWidget = new FakePaymentWidget();
    renderForm({ checkout, paymentWidget, captcha: new FakeCaptchaProvider("error") });

    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: /Pagar/ }));

    await waitFor(() => expect(paymentWidget.opened).toEqual([pending.payment]));
    expect(checkout.orders).toEqual([]);
    expect(
      screen.queryByText("Completa la verificación de seguridad para continuar."),
    ).not.toBeInTheDocument();
  });

  it("si cobra menos que el total que se ve (crédito reservado), lo dice al reabrir", async () => {
    const user = userEvent.setup();
    const checkout = new FakeCheckoutRepository({ currentOrders: [pending] });
    const paymentWidget = new FakePaymentWidget();
    renderWithContainer(
      <CheckoutForm
        productSlug="plan-boxeo"
        level="basic"
        months={12}
        accessDays={365}
        totalCop={240000}
      />,
      {
        checkout,
        paymentWidget,
      },
    );

    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: /Pagar/ }));

    expect(
      await screen.findByText(/Retomamos tu pago pendiente por \$\s160\.000\./),
    ).toBeInTheDocument();
    expect(checkout.orders).toEqual([]);
  });

  it("con otro correo es otra compra: pide el captcha y crea otra orden", async () => {
    const user = userEvent.setup();
    const checkout = new FakeCheckoutRepository({ currentOrders: [pending] });
    const paymentWidget = new FakePaymentWidget();
    renderForm({ checkout, paymentWidget });

    await user.type(screen.getByLabelText("Nombre"), "Otra Persona");
    await user.type(screen.getByLabelText("Correo"), "otra@correo.com");
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: /Pagar/ }));

    await waitFor(() => expect(checkout.orders).toHaveLength(1));
    expect(paymentWidget.opened).toEqual([sampleCreatedOrder.payment]);
  });

  it("sin Widget vigente (la orden venció o ya se resolvió) y sin captcha, lo pide", async () => {
    const user = userEvent.setup();
    const checkout = new FakeCheckoutRepository({ currentOrders: [samplePendingOrder] });
    renderForm({ checkout, captcha: new FakeCaptchaProvider("error") });

    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: /Pagar/ }));

    expect(
      await screen.findByText("Completa la verificación de seguridad para continuar."),
    ).toBeInTheDocument();
    expect(checkout.orders).toEqual([]);
    expect(screen.queryByText(/Algo salió mal/)).not.toBeInTheDocument();
  });
});
