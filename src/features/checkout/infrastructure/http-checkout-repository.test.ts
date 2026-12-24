import type { AxiosInstance } from "axios";

import { AppError } from "@/shared/domain/errors";

import { HttpCheckoutRepository } from "./http-checkout-repository";

// Prueba de contrato (guía front §11.2): respuestas reales de la API local (`develop` con el
// `make seed`) a GET /products/plan-boxeo, POST /orders y GET /checkout/order.
const quoteResponse = {
  slug: "plan-boxeo",
  name: "Plan Boxeo",
  type: "plan",
  access_days: 365,
  includes: ["boxeo"],
  price_cop: 160000,
  credit_cop: 0,
  total_cop: 160000,
  credit_reason: null,
  has_session: false,
  months: 12,
  options: [{ months: 12, access_days: 365, price_cop: 160000 }],
  credit_lost_cop: 0,
  suggested_months: null,
  level: "basic",
  level_discount_pct: 0,
  level_discount_cop: 0,
};

const createOrderResponse = {
  reference: "NXF-GT8J42",
  status: "pending",
  price_cop: 160000,
  credit_cop: 0,
  total_cop: 160000,
  level_discount_cop: 0,
  widget: {
    public_key: "pub_test_…",
    currency: "COP",
    amount_in_cents: 16000000,
    reference: "NXF-GT8J42",
    signature_integrity: "9576180ba53eb57db74ab0e770c07bc71253e474b145598574ec7be2eef50fd5",
    redirect_url: "http://localhost:5173/pago/resultado",
    expiration_time: "2026-12-08T18:09:55.195Z",
    customer_data: {
      email: "laura@correo.com",
      full_name: "Laura Gómez",
      phone_number: "3001234567",
      phone_number_prefix: "+57",
    },
  },
};

const pendingOrderResponse = {
  reference: "NXF-GT8J42",
  status: "pending",
  product: { slug: "plan-boxeo", name: "Plan Boxeo" },
  access: null,
  widget: null,
  access_days: 365,
  level: "basic",
};

function fakeHttp(overrides: { get?: jest.Mock; post?: jest.Mock }) {
  const http = { get: jest.fn(), post: jest.fn(), ...overrides };
  return { http, repo: new HttpCheckoutRepository(http as unknown as AxiosInstance) };
}

function resolving(data: unknown): jest.Mock {
  return jest.fn().mockResolvedValue({ data, status: 200 });
}

describe("HttpCheckoutRepository", () => {
  it("cotiza un producto con los montos tal cual los calcula la API", async () => {
    const { http, repo } = fakeHttp({ get: resolving(quoteResponse) });

    const quote = await repo.quote("plan-boxeo");

    expect(http.get).toHaveBeenCalledWith("/api/v1/products/plan-boxeo", { params: {} });
    expect(quote).toEqual({
      slug: "plan-boxeo",
      name: "Plan Boxeo",
      months: 12,
      options: [{ months: 12, accessDays: 365, priceCop: 160000 }],
      accessDays: 365,
      includes: ["boxeo"],
      level: "basic",
      priceCop: 160000,
      levelDiscountCop: 0,
      levelDiscountPct: 0,
      creditCop: 0,
      totalCop: 160000,
      creditReason: null,
      hasSession: false,
      creditLostCop: 0,
      suggestedMonths: null,
    });
  });

  it("cotiza la duración elegida y trae el aviso de crédito que se pierde (PAK-5)", async () => {
    const { http, repo } = fakeHttp({
      get: resolving({
        ...quoteResponse,
        slug: "pack-completo",
        months: 1,
        access_days: 30,
        credit_lost_cop: 121500,
        suggested_months: 6,
      }),
    });

    const quote = await repo.quote("pack-completo", 1);

    expect(http.get).toHaveBeenCalledWith("/api/v1/products/pack-completo", {
      params: { months: 1 },
    });
    expect(quote).toMatchObject({ months: 1, creditLostCop: 121500, suggestedMonths: 6 });
  });

  it("cotiza el nivel elegido con el descuento por subir de nivel tal cual lo manda la API (NIV-4)", async () => {
    const { http, repo } = fakeHttp({
      get: resolving({
        ...quoteResponse,
        level: "intermediate",
        level_discount_pct: 20,
        level_discount_cop: 32000,
        total_cop: 128000,
        has_session: true,
      }),
    });

    const quote = await repo.quote("plan-boxeo", 3, "intermediate");

    expect(http.get).toHaveBeenCalledWith("/api/v1/products/plan-boxeo", {
      params: { months: 3, level: "intermediate" },
    });
    expect(quote).toMatchObject({
      level: "intermediate",
      priceCop: 160000,
      levelDiscountPct: 20,
      levelDiscountCop: 32000,
      totalCop: 128000,
    });
  });

  it("un producto sin niveles (acceso directo) cotiza sin nivel", async () => {
    const { repo } = fakeHttp({
      get: resolving({ ...quoteResponse, slug: "acceso-directo", type: "direct", level: null }),
    });

    expect((await repo.quote("acceso-directo")).level).toBeNull();
  });

  it("dice si hay sesión de alumno sin llamar a /me", async () => {
    const { http, repo } = fakeHttp({ get: resolving({ ...quoteResponse, has_session: true }) });

    expect((await repo.quote("plan-boxeo")).hasSession).toBe(true);
    expect(http.get).toHaveBeenCalledTimes(1);
  });

  it("mantiene el crédito y su motivo cuando la API lo aplica", async () => {
    const { repo } = fakeHttp({
      get: resolving({
        ...quoteResponse,
        slug: "pack-completo",
        credit_cop: 160000,
        total_cop: 80000,
        price_cop: 240000,
        credit_reason: "Ya pagaste Boxeo",
      }),
    });

    const quote = await repo.quote("pack-completo");

    expect(quote).toMatchObject({
      priceCop: 240000,
      creditCop: 160000,
      totalCop: 80000,
      creditReason: "Ya pagaste Boxeo",
    });
  });

  it("no llama a la API con un slug que no puede ser un producto", async () => {
    const { http, repo } = fakeHttp({});

    await expect(repo.quote("../admin")).rejects.toMatchObject({
      code: "PRODUCT_UNAVAILABLE",
    });
    expect(http.get).not.toHaveBeenCalled();
  });

  it("crea la orden en snake_case y devuelve los parámetros del Widget sin tocarlos", async () => {
    const { http, repo } = fakeHttp({ post: resolving(createOrderResponse) });

    const order = await repo.createOrder({
      productSlug: "plan-boxeo",
      months: 12,
      level: "basic",
      name: "Laura Gómez",
      email: "laura@correo.com",
      whatsapp: "+573001234567",
      acceptedTermsVersion: "2026-10",
      captchaToken: "token-turnstile",
    });

    expect(http.post).toHaveBeenCalledWith("/api/v1/orders", {
      product_slug: "plan-boxeo",
      months: 12,
      level: "basic",
      name: "Laura Gómez",
      email: "laura@correo.com",
      whatsapp: "+573001234567",
      accepted_terms_version: "2026-10",
      turnstile_token: "token-turnstile",
    });
    expect(order).toEqual({
      reference: "NXF-GT8J42",
      priceCop: 160000,
      levelDiscountCop: 0,
      creditCop: 0,
      totalCop: 160000,
      payment: {
        publicKey: "pub_test_…",
        currency: "COP",
        amountInCents: 16000000,
        reference: "NXF-GT8J42",
        signatureIntegrity: "9576180ba53eb57db74ab0e770c07bc71253e474b145598574ec7be2eef50fd5",
        redirectUrl: "http://localhost:5173/pago/resultado",
        expirationTime: "2026-12-08T18:09:55.195Z",
        customerData: {
          email: "laura@correo.com",
          fullName: "Laura Gómez",
          phoneNumber: "3001234567",
          phoneNumberPrefix: "+57",
        },
      },
    });
  });

  it("envía el WhatsApp vacío cuando la persona no lo dio", async () => {
    const { http, repo } = fakeHttp({ post: resolving(createOrderResponse) });

    await repo.createOrder({
      productSlug: "plan-boxeo",
      months: 12,
      level: "basic",
      name: "Laura Gómez",
      email: "laura@correo.com",
      whatsapp: null,
      acceptedTermsVersion: "2026-10",
      captchaToken: "token-turnstile",
    });

    expect(http.post).toHaveBeenCalledWith(
      "/api/v1/orders",
      expect.objectContaining({ whatsapp: "" }),
    );
  });

  it("no manda nivel en lo que no tiene niveles (acceso directo)", async () => {
    const { http, repo } = fakeHttp({ post: resolving(createOrderResponse) });

    await repo.createOrder({
      productSlug: "acceso-directo",
      months: null,
      level: null,
      name: "Laura Gómez",
      email: "laura@correo.com",
      whatsapp: null,
      acceptedTermsVersion: "2026-10",
      captchaToken: "token-turnstile",
    });

    expect(http.post.mock.calls[0]?.[1]).not.toHaveProperty("level");
  });

  it("lee la orden pendiente de este navegador", async () => {
    const { http, repo } = fakeHttp({ get: resolving(pendingOrderResponse) });

    const order = await repo.getCurrentOrder();

    expect(http.get).toHaveBeenCalledWith("/api/v1/checkout/order");
    expect(order).toEqual({
      reference: "NXF-GT8J42",
      status: "pending",
      product: { slug: "plan-boxeo", name: "Plan Boxeo" },
      level: "basic",
      accessDays: 365,
      result: null,
      payment: null,
    });
  });

  it("trae el Widget de la orden pendiente para reabrirlo, igual que al crearla", async () => {
    const { repo } = fakeHttp({
      get: resolving({ ...pendingOrderResponse, widget: createOrderResponse.widget }),
    });

    const order = await repo.getCurrentOrder();

    expect(order?.payment).toEqual({
      publicKey: "pub_test_…",
      currency: "COP",
      amountInCents: 16000000,
      reference: "NXF-GT8J42",
      signatureIntegrity: "9576180ba53eb57db74ab0e770c07bc71253e474b145598574ec7be2eef50fd5",
      redirectUrl: "http://localhost:5173/pago/resultado",
      expirationTime: "2026-12-08T18:09:55.195Z",
      customerData: {
        email: "laura@correo.com",
        fullName: "Laura Gómez",
        phoneNumber: "3001234567",
        phoneNumberPrefix: "+57",
      },
    });
  });

  it("mapea el código de una orden aprobada que creó la llave", async () => {
    const { repo } = fakeHttp({
      get: resolving({
        ...pendingOrderResponse,
        status: "approved",
        access: { new_key: true, code: "NXF-7KQ4-P9DM", can_start_session: true },
      }),
    });

    const order = await repo.getCurrentOrder();

    expect(order?.result).toEqual({
      newKey: true,
      code: "NXF-7KQ4-P9DM",
      canStartSession: true,
    });
  });

  it("devuelve null si este navegador no tiene cookie de checkout (204 sin cuerpo)", async () => {
    const { repo } = fakeHttp({ get: jest.fn().mockResolvedValue({ data: "", status: 204 }) });

    await expect(repo.getCurrentOrder()).resolves.toBeNull();
  });

  it("devuelve null si la cookie de este navegador no corresponde a ninguna orden (404)", async () => {
    const { repo } = fakeHttp({
      get: jest.fn().mockRejectedValue(new AppError("NOT_FOUND", 404)),
    });

    await expect(repo.getCurrentOrder()).resolves.toBeNull();
  });

  it("no oculta otros errores al leer la orden", async () => {
    const { repo } = fakeHttp({
      get: jest.fn().mockRejectedValue(new AppError("NETWORK_ERROR", 0)),
    });

    await expect(repo.getCurrentOrder()).rejects.toMatchObject({ code: "NETWORK_ERROR" });
  });

  it("un 404 que no viene de la API no se toma por 'no hay orden'", async () => {
    const { repo } = fakeHttp({
      get: jest.fn().mockRejectedValue(new AppError("UNKNOWN_ERROR", 404)),
    });

    await expect(repo.getCurrentOrder()).rejects.toMatchObject({ code: "UNKNOWN_ERROR" });
  });

  it("falla con un estado de orden que el front no conoce", async () => {
    const { repo } = fakeHttp({ get: resolving({ ...pendingOrderResponse, status: "created" }) });

    await expect(repo.getCurrentOrder()).rejects.toMatchObject({
      code: "UNEXPECTED_RESPONSE",
      status: 502,
    });
  });

  it("abre la sesión sin body", async () => {
    const { http, repo } = fakeHttp({ post: jest.fn().mockResolvedValue({ data: "" }) });

    await repo.startSession();

    expect(http.post).toHaveBeenCalledWith("/api/v1/checkout/session");
  });

  it("si la cookie de la compra ya venció, abrir la sesión no está permitido", async () => {
    const { repo } = fakeHttp({
      post: jest.fn().mockRejectedValue(new AppError("NOT_FOUND", 404)),
    });

    await expect(repo.startSession()).rejects.toMatchObject({
      code: "CHECKOUT_SESSION_NOT_ALLOWED",
      status: 409,
    });
  });

  it("no oculta otros errores al abrir la sesión", async () => {
    const { repo } = fakeHttp({
      post: jest.fn().mockRejectedValue(new AppError("NETWORK_ERROR", 0)),
    });

    await expect(repo.startSession()).rejects.toMatchObject({ code: "NETWORK_ERROR" });
  });

  it("con sesión devuelve el nombre y el correo de GET /me", async () => {
    const { http, repo } = fakeHttp({
      get: resolving({ name: "Laura Gómez", email: "laura@correo.com", public_id: "FRLAU2" }),
    });

    await expect(repo.sessionStudent()).resolves.toEqual({
      name: "Laura Gómez",
      email: "laura@correo.com",
    });
    expect(http.get).toHaveBeenCalledWith("/api/v1/me");
  });

  it("sin sesión (401) es un visitante, no un error", async () => {
    const { repo } = fakeHttp({
      get: jest.fn().mockRejectedValue(new AppError("UNAUTHENTICATED", 401)),
    });

    await expect(repo.sessionStudent()).resolves.toBeNull();
  });

  it("otros errores al leer la sesión sí fallan", async () => {
    const { repo } = fakeHttp({
      get: jest.fn().mockRejectedValue(new AppError("NETWORK_ERROR", 0)),
    });

    await expect(repo.sessionStudent()).rejects.toMatchObject({ code: "NETWORK_ERROR" });
  });

  it("cierra la sesión del alumno con POST /me/logout", async () => {
    const { http, repo } = fakeHttp({ post: resolving(null) });

    await expect(repo.endSession()).resolves.toBeUndefined();
    expect(http.post).toHaveBeenCalledWith("/api/v1/me/logout");
  });

  it("si la sesión ya había terminado (401), cerrarla no es un error", async () => {
    const { repo } = fakeHttp({
      post: jest.fn().mockRejectedValue(new AppError("UNAUTHENTICATED", 401)),
    });

    await expect(repo.endSession()).resolves.toBeUndefined();
  });

  it("otros errores al cerrar la sesión sí fallan", async () => {
    const { repo } = fakeHttp({
      post: jest.fn().mockRejectedValue(new AppError("NETWORK_ERROR", 0)),
    });

    await expect(repo.endSession()).rejects.toMatchObject({ code: "NETWORK_ERROR" });
  });
});
