import { AppError } from "@/shared/domain/errors";
import { FakeCheckoutRepository, sampleCreatedOrder } from "@/test/fakes/fake-checkout-repository";
import { FakePaymentWidget } from "@/test/fakes/fake-payment-widget";

import { orderKey, startCheckout } from "./start-checkout";

const input = {
  productSlug: "plan-boxeo",
  name: "  Laura Gómez ",
  email: " laura@correo.com ",
  whatsapp: "300 123 4567",
  captchaToken: "token-turnstile",
};

it("crea la orden con los datos limpios y la versión de los términos, y abre el Widget con sus parámetros", async () => {
  const checkout = new FakeCheckoutRepository();
  const paymentWidget = new FakePaymentWidget();

  const started = await startCheckout({ checkout, paymentWidget }, input, {
    onPaymentFinished: jest.fn(),
  });

  expect(checkout.orders).toEqual([
    {
      productSlug: "plan-boxeo",
      name: "Laura Gómez",
      email: "laura@correo.com",
      whatsapp: "+573001234567",
      acceptedTermsVersion: "2026-10",
      captchaToken: "token-turnstile",
    },
  ]);
  expect(paymentWidget.opened).toEqual([sampleCreatedOrder.payment]);
  expect(started).toEqual({ order: sampleCreatedOrder, reopened: false });
});

it("envía el WhatsApp como null si se dejó vacío", async () => {
  const checkout = new FakeCheckoutRepository();

  await startCheckout(
    { checkout, paymentWidget: new FakePaymentWidget() },
    { ...input, whatsapp: "" },
    { onPaymentFinished: jest.fn() },
  );

  expect(checkout.orders[0]?.whatsapp).toBeNull();
});

it("cuando la transacción termina en el Widget, manda a /pago/resultado", async () => {
  const paymentWidget = new FakePaymentWidget();
  const onPaymentFinished = jest.fn();
  await startCheckout({ checkout: new FakeCheckoutRepository(), paymentWidget }, input, {
    onPaymentFinished,
  });

  paymentWidget.finish();

  expect(onPaymentFinished).toHaveBeenCalledWith("/pago/resultado");
});

it("no abre el Widget si la API no crea la orden", async () => {
  const checkout = new FakeCheckoutRepository({
    errors: { createOrder: new AppError("PRODUCT_UNAVAILABLE", 409) },
  });
  const paymentWidget = new FakePaymentWidget();

  await expect(
    startCheckout({ checkout, paymentWidget }, input, { onPaymentFinished: jest.fn() }),
  ).rejects.toMatchObject({ code: "PRODUCT_UNAVAILABLE" });
  expect(paymentWidget.opened).toEqual([]);
});

describe("reabrir la orden ya creada", () => {
  const before = Date.parse(sampleCreatedOrder.payment.expirationTime) - 10 * 60_000;

  it("si no ha vencido, reabre el Widget sin crear otra orden", async () => {
    const checkout = new FakeCheckoutRepository();
    const paymentWidget = new FakePaymentWidget();

    const started = await startCheckout({ checkout, paymentWidget }, input, {
      onPaymentFinished: jest.fn(),
      previous: sampleCreatedOrder,
      now: before,
    });

    expect(checkout.orders).toEqual([]);
    expect(paymentWidget.opened).toEqual([sampleCreatedOrder.payment]);
    expect(started.reopened).toBe(true);
  });

  it("a menos de un minuto de vencer, crea otra", async () => {
    const checkout = new FakeCheckoutRepository();
    const expiresAt = Date.parse(sampleCreatedOrder.payment.expirationTime);

    const started = await startCheckout(
      { checkout, paymentWidget: new FakePaymentWidget() },
      input,
      { onPaymentFinished: jest.fn(), previous: sampleCreatedOrder, now: expiresAt - 30_000 },
    );

    expect(checkout.orders).toHaveLength(1);
    expect(started.reopened).toBe(false);
  });

  it("entrega la orden aunque el Widget no abra, para reabrirla después", async () => {
    const onOrder = jest.fn();
    const paymentWidget = new FakePaymentWidget(new AppError("PAYMENT_WIDGET_UNAVAILABLE", 0));

    await expect(
      startCheckout({ checkout: new FakeCheckoutRepository(), paymentWidget }, input, {
        onPaymentFinished: jest.fn(),
        onOrder,
      }),
    ).rejects.toThrow();
    expect(onOrder).toHaveBeenCalledWith(sampleCreatedOrder);
  });
});

it("orderKey es igual para los mismos datos escritos distinto", () => {
  expect(orderKey(input)).toBe(
    orderKey({ ...input, name: "Laura Gómez", email: "LAURA@correo.com", whatsapp: "3001234567" }),
  );
  expect(orderKey(input)).not.toBe(orderKey({ ...input, productSlug: "pack-completo" }));
});
