import type { PaymentParams } from "../domain/order";
import { WompiPaymentWidget } from "./wompi-payment-widget";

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

afterEach(() => {
  delete window.WidgetCheckout;
  jest.useRealTimers();
});

it("abre el Widget con los parámetros que firmó la API, sin tocarlos", async () => {
  const wompi = installWompi();

  await new WompiPaymentWidget().open(params, jest.fn());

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
    jest.fn(),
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

  await new WompiPaymentWidget().open(params, onFinished);
  wompi.callbacks[0]!({ transaction: { id: "12345-1700000000-00000" } });

  expect(onFinished).toHaveBeenCalledWith({ transactionId: "12345-1700000000-00000" });
});

it("espera a que widget.js termine de cargar", async () => {
  jest.useFakeTimers();
  const opening = new WompiPaymentWidget({ timeoutMs: 1000, intervalMs: 100 }).open(
    params,
    jest.fn(),
  );

  await jest.advanceTimersByTimeAsync(300);
  const wompi = installWompi();
  await jest.advanceTimersByTimeAsync(100);
  await opening;

  expect(wompi.configs).toHaveLength(1);
});

it("falla con PAYMENT_WIDGET_UNAVAILABLE si widget.js no carga a tiempo", async () => {
  jest.useFakeTimers();
  const opening = new WompiPaymentWidget({ timeoutMs: 1000, intervalMs: 100 }).open(
    params,
    jest.fn(),
  );
  const assertion = expect(opening).rejects.toMatchObject({ code: "PAYMENT_WIDGET_UNAVAILABLE" });

  await jest.advanceTimersByTimeAsync(1100);
  await assertion;
});
