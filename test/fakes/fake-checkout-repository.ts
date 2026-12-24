import type { CheckoutRepository } from "@/features/checkout/application/ports";
import type { CreatedOrder, CurrentOrder, OrderRequest } from "@/features/checkout/domain/order";
import type { Quote, SessionStudent } from "@/features/checkout/domain/quote";
import { AppError } from "@/shared/domain/errors";
import type { PurchaseLevel } from "@/shared/domain/purchase-levels";

/** Cotización de `GET /products/plan-boxeo` del `make seed` del back. */
export const sampleQuote: Quote = {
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
};

/** Orden recién creada con la forma de `POST /orders`. */
export const sampleCreatedOrder: CreatedOrder = {
  reference: "NXF-8F3K2M",
  priceCop: 160000,
  levelDiscountCop: 0,
  creditCop: 0,
  totalCop: 160000,
  payment: {
    publicKey: "pub_test_fake",
    currency: "COP",
    amountInCents: 16000000,
    reference: "NXF-8F3K2M",
    signatureIntegrity: "a1b2c3",
    redirectUrl: "http://localhost:3000/pago/resultado",
    expirationTime: "2026-10-23T15:30:00.000Z",
    customerData: {
      email: "laura@correo.com",
      fullName: "Laura Gómez",
      phoneNumber: "3001234567",
      phoneNumberPrefix: "+57",
    },
  },
};

/** Orden de `GET /checkout/order` mientras Wompi no confirma el pago. */
export const samplePendingOrder: CurrentOrder = {
  reference: "NXF-8F3K2M",
  status: "pending",
  product: { slug: "plan-boxeo", name: "Plan Boxeo" },
  level: "basic",
  accessDays: 365,
  result: null,
  payment: null,
};

/** La orden pendiente cuyo Widget sigue vigente: `GET /checkout/order` lo trae para reabrirlo. */
export const samplePendingOrderWithWidget: CurrentOrder = {
  ...samplePendingOrder,
  payment: sampleCreatedOrder.payment,
};

/** La misma orden aprobada, cuando creó la llave: trae el código y permite abrir la sesión. */
export const sampleApprovedOrder: CurrentOrder = {
  ...samplePendingOrder,
  status: "approved",
  result: { newKey: true, code: "NXF-7KQ4-P9DM", canStartSession: true },
};

type FakeCheckoutOptions = {
  /**
   * Cotizaciones por slug; un slug ausente falla con PRODUCT_UNAVAILABLE, como la API. Otra
   * duración se busca como `"slug:meses"`; si no está, sale de `options` de la del slug (sin
   * crédito), y una que no esté en `options` falla con DURATION_UNAVAILABLE. Otro nivel se busca
   * como `"slug@nivel"`; si no está, es la del slug en ese nivel sin descuento. Un nivel en una
   * cotización sin nivel (`level: null`) falla con LEVEL_UNAVAILABLE, como la API.
   */
  quotes?: Record<string, Quote>;
  createdOrder?: CreatedOrder;
  /**
   * Respuestas sucesivas de `getCurrentOrder` (p. ej. pendiente y luego aprobada, para probar la
   * consulta cada 3 s). Un `Error` en la lista hace fallar esa consulta. Después de la última se
   * repite la última.
   */
  currentOrders?: (CurrentOrder | null | Error)[];
  /**
   * El alumno de la sesión de este navegador; `null` (por defecto) es un visitante. Con alumno,
   * la cotización dice `hasSession: true`, como la API.
   */
  student?: SessionStudent | null;
  /** Lo que dice la cotización sobre la sesión, si no es lo que se deduce de `student`. */
  hasSession?: boolean;
  /** Error con el que falla un método puntual (CAPTCHA_REQUIRED al crear la orden, red caída…). */
  errors?: Partial<Record<keyof CheckoutRepository, Error>>;
};

/** Checkout en memoria: guarda las órdenes pedidas y las sesiones abiertas. */
export class FakeCheckoutRepository implements CheckoutRepository {
  readonly orders: OrderRequest[] = [];
  sessionsStarted = 0;
  currentOrderCalls = 0;
  quoteCalls = 0;
  /** Las duraciones pedidas, en orden (`null`: la de por defecto). */
  readonly quotedMonths: (number | null)[] = [];
  /** Los niveles pedidos, en orden (`null`: sin nivel, el Básico en un plan o el pack). */
  readonly quotedLevels: (PurchaseLevel | null)[] = [];
  sessionStudentCalls = 0;
  sessionsEnded = 0;

  // Map y no un objeto: "constructor" o "toString" no deben parecer productos existentes.
  private readonly quotes: Map<string, Quote>;
  private readonly createdOrder: CreatedOrder;
  private currentOrders: (CurrentOrder | null | Error)[];
  private currentOrdersOffset = 0;
  private readonly errors: Partial<Record<keyof CheckoutRepository, Error>>;
  private readonly student: SessionStudent | null;
  private readonly hasSession: boolean;

  constructor({
    quotes = { [sampleQuote.slug]: sampleQuote },
    createdOrder = sampleCreatedOrder,
    currentOrders = [null],
    student = null,
    hasSession = student !== null,
    errors = {},
  }: FakeCheckoutOptions = {}) {
    this.student = student;
    this.hasSession = hasSession;
    this.quotes = new Map(Object.entries(quotes));
    this.createdOrder = createdOrder;
    this.currentOrders = currentOrders;
    this.errors = errors;
  }

  async quote(
    productSlug: string,
    months: number | null = null,
    level: PurchaseLevel | null = null,
  ): Promise<Quote> {
    this.quoteCalls += 1;
    this.quotedMonths.push(months);
    this.quotedLevels.push(level);
    if (this.errors.quote) throw this.errors.quote;
    const base = this.quotes.get(productSlug);
    if (!base) throw new AppError("PRODUCT_UNAVAILABLE", 409);
    if (level !== null && base.level === null) throw new AppError("LEVEL_UNAVAILABLE", 422);
    const quote =
      level === null || level === base.level
        ? base
        : (this.quotes.get(`${productSlug}@${level}`) ?? {
            ...base,
            level,
            levelDiscountCop: 0,
            levelDiscountPct: 0,
            totalCop: base.priceCop - base.creditCop,
          });
    if (months === null || months === quote.months)
      return { ...quote, hasSession: this.hasSession };
    const exact = this.quotes.get(`${productSlug}:${months}`);
    if (exact) return { ...exact, hasSession: this.hasSession };
    const option = quote.options.find((candidate) => candidate.months === months);
    if (!option) throw new AppError("DURATION_UNAVAILABLE", 422);
    return {
      ...quote,
      months,
      accessDays: option.accessDays,
      priceCop: option.priceCop,
      levelDiscountCop: 0,
      levelDiscountPct: 0,
      creditCop: 0,
      totalCop: option.priceCop,
      creditReason: null,
      creditLostCop: 0,
      suggestedMonths: null,
      hasSession: this.hasSession,
    };
  }

  async sessionStudent(): Promise<SessionStudent | null> {
    this.sessionStudentCalls += 1;
    if (this.errors.sessionStudent) throw this.errors.sessionStudent;
    return this.student;
  }

  async endSession(): Promise<void> {
    if (this.errors.endSession) throw this.errors.endSession;
    this.sessionsEnded += 1;
  }

  async createOrder(order: OrderRequest): Promise<CreatedOrder> {
    if (this.errors.createOrder) throw this.errors.createOrder;
    this.orders.push(order);
    return this.createdOrder;
  }

  /** Cambia lo que responde `getCurrentOrder` desde ya (p. ej. la orden se aprobó después). */
  setCurrentOrders(currentOrders: (CurrentOrder | null | Error)[]): void {
    this.currentOrders = currentOrders;
    this.currentOrdersOffset = this.currentOrderCalls;
  }

  async getCurrentOrder(): Promise<CurrentOrder | null> {
    if (this.errors.getCurrentOrder) throw this.errors.getCurrentOrder;
    const call = this.currentOrderCalls - this.currentOrdersOffset;
    const index = Math.min(call, this.currentOrders.length - 1);
    this.currentOrderCalls += 1;
    const response = this.currentOrders[index] ?? null;
    if (response instanceof Error) throw response;
    return response;
  }

  async startSession(): Promise<void> {
    if (this.errors.startSession) throw this.errors.startSession;
    this.sessionsStarted += 1;
  }
}
