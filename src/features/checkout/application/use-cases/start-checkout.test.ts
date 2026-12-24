import { AppError } from "@/shared/domain/errors";
import {
  FakeCheckoutRepository,
  sampleApprovedOrder,
  sampleCreatedOrder,
  samplePendingOrder,
  samplePendingOrderWithWidget,
} from "@/test/fakes/fake-checkout-repository";
import { FakePaymentWidget } from "@/test/fakes/fake-payment-widget";

import { orderKey, startCheckout } from "./start-checkout";

const input = {
  productSlug: "plan-boxeo",
  level: "basic" as const,
  months: 12,
  accessDays: 365,
  name: "  Laura Gómez ",
  email: " laura@correo.com ",
  whatsapp: "300 123 4567",
  shownTotalCop: 160000,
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
      months: 12,
      level: "basic",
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

it("orderKey depende del producto, el nivel, la duración y el correo, no del nombre ni del WhatsApp", () => {
  expect(orderKey(input)).toBe(
    orderKey({ productSlug: "plan-boxeo", level: "basic", months: 12, email: "LAURA@correo.com" }),
  );
  expect(orderKey(input)).not.toBe(orderKey({ ...input, productSlug: "pack-completo" }));
  expect(orderKey(input)).not.toBe(orderKey({ ...input, level: "intermediate" }));
  expect(orderKey(input)).not.toBe(orderKey({ ...input, months: 3 }));
  expect(orderKey(input)).not.toBe(orderKey({ ...input, email: "otra@correo.com" }));
});

it("crea la orden con el nivel elegido (NIV-1)", async () => {
  const checkout = new FakeCheckoutRepository();

  await startCheckout(
    { checkout, paymentWidget: new FakePaymentWidget() },
    { ...input, level: "intermediate" },
    { onPaymentFinished: jest.fn() },
  );

  expect(checkout.orders[0]?.level).toBe("intermediate");
});

describe("orden pendiente de este navegador, tras recargar (#168)", () => {
  const before = Date.parse(sampleCreatedOrder.payment.expirationTime) - 10 * 60_000;
  const deps = (currentOrders: ConstructorParameters<typeof FakeCheckoutRepository>[0]) => ({
    checkout: new FakeCheckoutRepository(currentOrders),
    paymentWidget: new FakePaymentWidget(),
  });

  it("reabre su Widget sin crear otra orden ni gastar el captcha", async () => {
    const { checkout, paymentWidget } = deps({ currentOrders: [samplePendingOrderWithWidget] });

    const started = await startCheckout(
      { checkout, paymentWidget },
      { ...input, captchaToken: "" },
      { onPaymentFinished: jest.fn(), now: before },
    );

    expect(checkout.orders).toEqual([]);
    expect(paymentWidget.opened).toEqual([sampleCreatedOrder.payment]);
    expect(started).toEqual({
      order: { reference: "NXF-8F3K2M", payment: sampleCreatedOrder.payment },
      reopened: true,
    });
  });

  it.each([
    ["sin Widget (vencido o ya resuelta)", samplePendingOrder, input.productSlug, input.email],
    [
      "aprobada",
      { ...samplePendingOrderWithWidget, status: "approved" as const },
      input.productSlug,
      input.email,
    ],
    ["de otro producto", samplePendingOrderWithWidget, "pack-completo", input.email],
    ["de otro correo", samplePendingOrderWithWidget, input.productSlug, "otra@correo.com"],
    ["sin orden en este navegador", null, input.productSlug, input.email],
  ])("%s: crea otra orden", async (_case, current, productSlug, email) => {
    const { checkout, paymentWidget } = deps({ currentOrders: [current] });

    await startCheckout(
      { checkout, paymentWidget },
      { ...input, productSlug, email },
      { onPaymentFinished: jest.fn(), now: before },
    );

    expect(checkout.orders).toHaveLength(1);
  });

  it("no reabre una orden a punto de vencer", async () => {
    const { checkout, paymentWidget } = deps({ currentOrders: [samplePendingOrderWithWidget] });
    const expiresAt = Date.parse(sampleCreatedOrder.payment.expirationTime);

    await startCheckout({ checkout, paymentWidget }, input, {
      onPaymentFinished: jest.fn(),
      now: expiresAt - 30_000,
    });

    expect(checkout.orders).toHaveLength(1);
  });

  it("sin orden que reabrir y sin captcha falla con CAPTCHA_REQUIRED sin crear nada", async () => {
    const { checkout, paymentWidget } = deps({ currentOrders: [null] });

    await expect(
      startCheckout(
        { checkout, paymentWidget },
        { ...input, captchaToken: "" },
        { onPaymentFinished: jest.fn(), now: before },
      ),
    ).rejects.toMatchObject({ code: "CAPTCHA_REQUIRED" });
    expect(checkout.orders).toEqual([]);
    expect(paymentWidget.opened).toEqual([]);
  });

  it("si no se pudo consultar la orden, falla sin crear otra (el crédito sigue en la pendiente)", async () => {
    const { checkout, paymentWidget } = deps({
      errors: { getCurrentOrder: new AppError("NETWORK_ERROR", 0) },
    });

    await expect(
      startCheckout({ checkout, paymentWidget }, input, {
        onPaymentFinished: jest.fn(),
        now: before,
      }),
    ).rejects.toMatchObject({ code: "NETWORK_ERROR" });
    expect(checkout.orders).toEqual([]);
  });

  it("reabre una pendiente que cobra menos que el total que se ve (crédito reservado), no una que cobra más", async () => {
    const credit = deps({ currentOrders: [samplePendingOrderWithWidget] });
    await startCheckout(
      credit,
      { ...input, shownTotalCop: 240000 },
      {
        onPaymentFinished: jest.fn(),
        now: before,
      },
    );
    expect(credit.checkout.orders).toEqual([]);

    const higher = deps({ currentOrders: [samplePendingOrderWithWidget] });
    await startCheckout(
      higher,
      { ...input, shownTotalCop: 80000 },
      {
        onPaymentFinished: jest.fn(),
        now: before,
      },
    );
    expect(higher.checkout.orders).toHaveLength(1);
  });

  it("consulta la orden una sola vez aunque la de la página ya no sea la de la cookie", async () => {
    const { checkout, paymentWidget } = deps({
      currentOrders: [{ ...samplePendingOrder, reference: "NXF-OTRA00" }],
    });

    await startCheckout({ checkout, paymentWidget }, input, {
      onPaymentFinished: jest.fn(),
      previous: sampleCreatedOrder,
      now: before,
    });

    expect(checkout.currentOrderCalls).toBe(1);
    expect(checkout.orders).toHaveLength(1);
  });
});
