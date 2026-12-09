import { AppError } from "@/shared/domain/errors";
import {
  FakeCheckoutRepository,
  sampleApprovedOrder,
  sampleCreatedOrder,
  samplePendingOrder,
} from "@/test/fakes/fake-checkout-repository";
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

  it("si sigue pendiente y no ha vencido, reabre el Widget sin crear otra orden", async () => {
    const checkout = new FakeCheckoutRepository({ currentOrders: [samplePendingOrder] });
    const paymentWidget = new FakePaymentWidget();

    const started = await startCheckout(
      { checkout, paymentWidget },
      { ...input, captchaToken: "" },
      { onPaymentFinished: jest.fn(), previous: sampleCreatedOrder, now: before },
    );

    expect(checkout.orders).toEqual([]);
    expect(paymentWidget.opened).toEqual([sampleCreatedOrder.payment]);
    expect(started.reopened).toBe(true);
  });

  it("si ya se resolvió (pago lento que terminó), va al resultado en vez de cobrar otra vez", async () => {
    const checkout = new FakeCheckoutRepository({ currentOrders: [sampleApprovedOrder] });
    const paymentWidget = new FakePaymentWidget();
    const onPaymentFinished = jest.fn();

    await startCheckout({ checkout, paymentWidget }, input, {
      onPaymentFinished,
      previous: sampleCreatedOrder,
      now: before,
    });

    expect(onPaymentFinished).toHaveBeenCalledWith("/pago/resultado");
    expect(paymentWidget.opened).toEqual([]);
    expect(checkout.orders).toEqual([]);
  });

  it("si la cookie ya no apunta a ella, crea otra con el captcha", async () => {
    const checkout = new FakeCheckoutRepository({ currentOrders: [null] });

    const started = await startCheckout(
      { checkout, paymentWidget: new FakePaymentWidget() },
      input,
      { onPaymentFinished: jest.fn(), previous: sampleCreatedOrder, now: before },
    );

    expect(checkout.orders).toHaveLength(1);
    expect(started.reopened).toBe(false);
  });

  it("si contaba con reabrir y ya no se puede, pide el captcha en vez de crear sin él", async () => {
    const checkout = new FakeCheckoutRepository({ currentOrders: [samplePendingOrder] });
    const expiresAt = Date.parse(sampleCreatedOrder.payment.expirationTime);

    await expect(
      startCheckout(
        { checkout, paymentWidget: new FakePaymentWidget() },
        { ...input, captchaToken: "" },
        { onPaymentFinished: jest.fn(), previous: sampleCreatedOrder, now: expiresAt - 30_000 },
      ),
    ).rejects.toMatchObject({ code: "CAPTCHA_REQUIRED" });
    expect(checkout.orders).toEqual([]);
  });

  it("si no se pudo consultar la orden, la reabre igual", async () => {
    const checkout = new FakeCheckoutRepository({
      currentOrders: [new AppError("NETWORK_ERROR", 0)],
    });
    const paymentWidget = new FakePaymentWidget();

    await startCheckout({ checkout, paymentWidget }, input, {
      onPaymentFinished: jest.fn(),
      previous: sampleCreatedOrder,
      now: before,
    });

    expect(paymentWidget.opened).toHaveLength(1);
    expect(checkout.orders).toEqual([]);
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

it("orderKey depende del producto y del correo, no del nombre ni del WhatsApp", () => {
  expect(orderKey(input)).toBe(orderKey({ productSlug: "plan-boxeo", email: "LAURA@correo.com" }));
  expect(orderKey(input)).not.toBe(orderKey({ ...input, productSlug: "pack-completo" }));
  expect(orderKey(input)).not.toBe(orderKey({ ...input, email: "otra@correo.com" }));
});
