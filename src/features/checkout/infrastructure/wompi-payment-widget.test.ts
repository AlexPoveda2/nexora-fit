import type { PaymentParams } from "../domain/order";
import { WOMPI_WIDGET_SCRIPT_URL, WompiPaymentWidget } from "./wompi-payment-widget";

const params: PaymentParams = {
  publicKey: "pub_test_abc",
  currency: "COP",
  amountInCents: 16000000,
  reference: "NXF-GT8J42",
  signatureIntegrity: "9576180ba53e",
  redirectUrl: "http://localhost:3110/pago/resultado",
  expirationTime: "2026-12-08T18:09:55.195Z",
  customerData: {
    email: "laura@correo.com",
    fullName: "Laura Gómez",
    phoneNumber: "3001234567",
    phoneNumberPrefix: "+57",
  },
};

type OpenCallback = (result: { transaction?: { id?: string } }) => void;

function installWompi() {
  const configs: unknown[] = [];
  const callbacks: OpenCallback[] = [];
  window.WidgetCheckout = jest.fn().mockImplementation((config: unknown) => {
    configs.push(config);
    return { open: (callback: OpenCallback) => callbacks.push(callback) };
  }) as unknown as Window["WidgetCheckout"];
  return { configs, callbacks };
}

function widgetScripts() {
  return document.head.querySelectorAll<HTMLScriptElement>(
    `script[src="${WOMPI_WIDGET_SCRIPT_URL}"]`,
  );
}

const noop = { onFinished: () => {} };

afterEach(() => {
  delete window.WidgetCheckout;
  widgetScripts().forEach((script) => script.remove());
  jest.useRealTimers();
});

it("abre el Widget con los parámetros que firmó la API, sin tocarlos", async () => {
  const wompi = installWompi();

  await new WompiPaymentWidget().open(params, noop);

  expect(wompi.configs).toEqual([
    {
      currency: "COP",
      amountInCents: 16000000,
      reference: "NXF-GT8J42",
      publicKey: "pub_test_abc",
      signature: { integrity: "9576180ba53e" },
      redirectUrl: "http://localhost:3110/pago/resultado",
      expirationTime: "2026-12-08T18:09:55.195Z",
      customerData: {
        email: "laura@correo.com",
        fullName: "Laura Gómez",
        phoneNumber: "3001234567",
        phoneNumberPrefix: "+57",
      },
    },
  ]);
});

it("sin WhatsApp no envía ni el número ni el prefijo (Wompi los pide juntos)", async () => {
  const wompi = installWompi();

  await new WompiPaymentWidget().open(
    { ...params, customerData: { ...params.customerData, phoneNumber: "" } },
    noop,
  );

  expect(wompi.configs[0]).toMatchObject({
    customerData: { email: "laura@correo.com", fullName: "Laura Gómez" },
  });
  expect(wompi.configs[0]).not.toHaveProperty("customerData.phoneNumber");
  expect(wompi.configs[0]).not.toHaveProperty("customerData.phoneNumberPrefix");
});

it("avisa el ID de la transacción cuando termina dentro del Widget", async () => {
  const wompi = installWompi();
  const onFinished = jest.fn();

  await new WompiPaymentWidget().open(params, { onFinished });
  wompi.callbacks[0]!({ transaction: { id: "12345-1700000000-00000" } });

  expect(onFinished).toHaveBeenCalledWith({ transactionId: "12345-1700000000-00000" });
});

it("espera el script que ya está cargando en la página", async () => {
  const pending = document.createElement("script");
  pending.src = WOMPI_WIDGET_SCRIPT_URL;
  document.head.appendChild(pending);

  const opening = new WompiPaymentWidget().open(params, noop);
  const wompi = installWompi();
  pending.dispatchEvent(new Event("load"));
  await opening;

  expect(widgetScripts()).toHaveLength(1);
  expect(wompi.configs).toHaveLength(1);
});

it("si widget.js falla, avisa PAYMENT_WIDGET_UNAVAILABLE y el siguiente intento lo vuelve a pedir", async () => {
  const widget = new WompiPaymentWidget();

  const opening = widget.open(params, noop);
  expect(widgetScripts()).toHaveLength(1);
  widgetScripts()[0]!.dispatchEvent(new Event("error"));

  await expect(opening).rejects.toMatchObject({ code: "PAYMENT_WIDGET_UNAVAILABLE" });
  expect(widgetScripts()).toHaveLength(0);

  const retry = widget.open(params, noop);
  expect(widgetScripts()).toHaveLength(1);
  const wompi = installWompi();
  widgetScripts()[0]!.dispatchEvent(new Event("load"));
  await retry;
  expect(wompi.configs).toHaveLength(1);
});

it("se rinde si widget.js no responde a tiempo", async () => {
  jest.useFakeTimers();
  const opening = new WompiPaymentWidget({ timeoutMs: 1000 }).open(params, noop);
  const assertion = expect(opening).rejects.toMatchObject({ code: "PAYMENT_WIDGET_UNAVAILABLE" });

  await jest.advanceTimersByTimeAsync(1000);
  await assertion;
  expect(widgetScripts()).toHaveLength(0);
});

it("no abre el pago si la persona se fue de la página mientras cargaba", async () => {
  const controller = new AbortController();
  const opening = new WompiPaymentWidget().open(params, { ...noop, signal: controller.signal });
  controller.abort();
  const wompi = installWompi();
  widgetScripts()[0]!.dispatchEvent(new Event("load"));
  await opening;

  expect(wompi.configs).toHaveLength(0);
});

it("traduce un error del Widget al abrir a PAYMENT_WIDGET_UNAVAILABLE", async () => {
  window.WidgetCheckout = jest.fn().mockImplementation(() => {
    throw new TypeError("config inválida");
  }) as unknown as Window["WidgetCheckout"];

  await expect(new WompiPaymentWidget().open(params, noop)).rejects.toMatchObject({
    code: "PAYMENT_WIDGET_UNAVAILABLE",
  });
});
