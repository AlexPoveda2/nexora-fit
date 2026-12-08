import type { CheckoutRepository } from "@/features/checkout/application/ports";
import type { CreatedOrder, CurrentOrder, OrderRequest } from "@/features/checkout/domain/order";
import type { Quote } from "@/features/checkout/domain/quote";
import { AppError } from "@/shared/domain/errors";

/** Cotización de `GET /products/plan-boxeo` del `make seed` del back. */
export const sampleQuote: Quote = {
  slug: "plan-boxeo",
  name: "Plan Boxeo",
  accessDays: 365,
  includes: ["boxeo"],
  priceCop: 160000,
  creditCop: 0,
  totalCop: 160000,
  creditReason: null,
};

/** Orden recién creada con la forma de `POST /orders`. */
export const sampleCreatedOrder: CreatedOrder = {
  reference: "NXF-8F3K2M",
  status: "pending",
  priceCop: 160000,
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

type FakeCheckoutOptions = {
  /** Cotizaciones por slug; un slug ausente falla con PRODUCT_UNAVAILABLE, como la API. */
  quotes?: Record<string, Quote>;
  createdOrder?: CreatedOrder;
  currentOrder?: CurrentOrder | null;
  /** Error con el que falla cualquier llamada (red caída, CAPTCHA_REQUIRED…). */
  failWith?: Error;
};

/** Checkout en memoria: guarda las órdenes pedidas y las sesiones abiertas. */
export class FakeCheckoutRepository implements CheckoutRepository {
  readonly orders: OrderRequest[] = [];
  sessionsStarted = 0;

  // Map y no un objeto: "constructor" o "toString" no deben parecer productos existentes.
  private readonly quotes: Map<string, Quote>;
  private readonly createdOrder: CreatedOrder;
  private readonly currentOrder: CurrentOrder | null;
  private readonly failWith?: Error;

  constructor({
    quotes = { [sampleQuote.slug]: sampleQuote },
    createdOrder = sampleCreatedOrder,
    currentOrder = null,
    failWith,
  }: FakeCheckoutOptions = {}) {
    this.quotes = new Map(Object.entries(quotes));
    this.createdOrder = createdOrder;
    this.currentOrder = currentOrder;
    this.failWith = failWith;
  }

  async quote(productSlug: string): Promise<Quote> {
    if (this.failWith) throw this.failWith;
    const quote = this.quotes.get(productSlug);
    if (!quote) throw new AppError("PRODUCT_UNAVAILABLE", 409);
    return quote;
  }

  async createOrder(order: OrderRequest): Promise<CreatedOrder> {
    if (this.failWith) throw this.failWith;
    this.orders.push(order);
    return this.createdOrder;
  }

  async getCurrentOrder(): Promise<CurrentOrder | null> {
    if (this.failWith) throw this.failWith;
    return this.currentOrder;
  }

  async startSession(): Promise<void> {
    if (this.failWith) throw this.failWith;
    this.sessionsStarted += 1;
  }
}
