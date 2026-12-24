import type { AxiosInstance } from "axios";

import { AppError } from "@/shared/domain/errors";
import { isPurchaseLevel, type PurchaseLevel } from "@/shared/domain/purchase-levels";
import type { components } from "@/shared/infrastructure/api/schema";

import type { CheckoutRepository } from "../application/ports";
import {
  isOrderStatus,
  type CreatedOrder,
  type CurrentOrder,
  type OrderRequest,
  type OrderStatus,
  type PaymentParams,
} from "../domain/order";
import type { Quote, SessionStudent } from "../domain/quote";

type Schemas = components["schemas"];
type ProductQuoteResponse = Schemas["ProductQuoteResponse"];
type CreateOrderRequest = Schemas["CreateOrderRequest"];
type CreateOrderResponse = Schemas["CreateOrderResponse"];
type CheckoutStatusResponse = Schemas["CheckoutStatusResponse"];
type StudentResponse = Schemas["StudentResponse"];
type WidgetResponse = Schemas["CheckoutWidgetSchema"];

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// El OpenAPI expone `status` como string libre. A diferencia de un nivel desconocido en una
// página de venta, aquí no hay un valor seguro por defecto: tomarlo por `pending` dejaría a
// /pago/resultado preguntando hasta el tope y tomarlo por final cortaría un pago en curso.
// Se falla con un error que la UI traduce a "Algo salió mal". Status 502 y no 0: el 0 es
// "sin conexión" (http/client.ts) y aquí la API sí respondió, pero con algo que no se entiende.
function toOrderStatus(value: string): OrderStatus {
  if (isOrderStatus(value)) return value;
  throw new AppError("UNEXPECTED_RESPONSE", 502, `Estado de orden desconocido: ${value}`);
}

function toQuote(response: ProductQuoteResponse): Quote {
  return {
    slug: response.slug,
    name: response.name,
    months: response.months,
    options: response.options.map((option) => ({
      months: option.months,
      accessDays: option.access_days,
      priceCop: option.price_cop,
    })),
    accessDays: response.access_days,
    includes: response.includes,
    // Un nivel que el front no conoce no se ofrece: se trata como un producto sin niveles.
    level: isPurchaseLevel(response.level) ? response.level : null,
    priceCop: response.price_cop,
    levelDiscountCop: response.level_discount_cop ?? 0,
    levelDiscountPct: response.level_discount_pct ?? 0,
    creditCop: response.credit_cop,
    totalCop: response.total_cop,
    creditReason: response.credit_reason || null,
    hasSession: response.has_session,
    creditLostCop: response.credit_lost_cop,
    suggestedMonths: response.suggested_months,
  };
}

function toCreateOrderRequest(order: OrderRequest): CreateOrderRequest {
  return {
    product_slug: order.productSlug,
    months: order.months,
    // Obligatorio en un plan o el pack (si falta, 422 `LEVEL_UNAVAILABLE`); en lo demás no va.
    ...(order.level ? { level: order.level } : {}),
    name: order.name,
    email: order.email,
    // El campo es obligatorio en el contrato; sin WhatsApp va vacío y la API lo guarda así.
    whatsapp: order.whatsapp ?? "",
    accepted_terms_version: order.acceptedTermsVersion,
    turnstile_token: order.captchaToken,
  };
}

// `POST /orders` y `GET /checkout/order` entregan el Widget con la misma forma.
function toPaymentParams(widget: WidgetResponse): PaymentParams {
  return {
    publicKey: widget.public_key,
    currency: widget.currency,
    amountInCents: widget.amount_in_cents,
    reference: widget.reference,
    signatureIntegrity: widget.signature_integrity,
    redirectUrl: widget.redirect_url,
    expirationTime: widget.expiration_time,
    customerData: {
      email: widget.customer_data.email,
      fullName: widget.customer_data.full_name,
      phoneNumber: widget.customer_data.phone_number,
      phoneNumberPrefix: widget.customer_data.phone_number_prefix,
    },
  };
}

function toCreatedOrder(response: CreateOrderResponse): CreatedOrder {
  return {
    reference: response.reference,
    priceCop: response.price_cop,
    levelDiscountCop: response.level_discount_cop ?? 0,
    creditCop: response.credit_cop,
    totalCop: response.total_cop,
    payment: toPaymentParams(response.widget),
  };
}

function toCurrentOrder(response: CheckoutStatusResponse): CurrentOrder {
  const { access } = response;
  return {
    reference: response.reference,
    status: toOrderStatus(response.status),
    product: { slug: response.product.slug, name: response.product.name },
    level: isPurchaseLevel(response.level) ? response.level : null,
    accessDays: response.access_days,
    result: access
      ? { newKey: access.new_key, code: access.code, canStartSession: access.can_start_session }
      : null,
    payment: response.widget ? toPaymentParams(response.widget) : null,
  };
}

// Mismas rutas con /api/v1 completo que HttpCatalogRepository. Este repositorio solo se usa en el
// navegador: la cookie nxf_checkout la pone y la lee el proxy de Next (guía front §5.4).
export class HttpCheckoutRepository implements CheckoutRepository {
  constructor(private readonly http: AxiosInstance) {}

  async quote(
    productSlug: string,
    months?: number | null,
    level?: PurchaseLevel | null,
  ): Promise<Quote> {
    // Un slug fuera del formato no puede ser un producto. La API responde 409
    // PRODUCT_UNAVAILABLE a un slug que no existe, y aquí se responde igual sin llamarla.
    if (!SLUG.test(productSlug)) throw new AppError("PRODUCT_UNAVAILABLE", 409);
    const { data } = await this.http.get<ProductQuoteResponse>(`/api/v1/products/${productSlug}`, {
      // Solo lo elegido: sin `months`, la duración por defecto; sin `level`, el Básico (y nada en
      // un producto sin niveles, que respondería 422 LEVEL_UNAVAILABLE).
      params: {
        ...(months ? { months } : {}),
        ...(level ? { level } : {}),
      },
    });
    return toQuote(data);
  }

  async sessionStudent(): Promise<SessionStudent | null> {
    try {
      const { data } = await this.http.get<StudentResponse>("/api/v1/me");
      return { name: data.name, email: data.email };
    } catch (error) {
      // Sin sesión (o vencida) se compra como visitante: no se va al login desde el checkout.
      if (error instanceof AppError && error.status === 401) return null;
      throw error;
    }
  }

  async endSession(): Promise<void> {
    try {
      await this.http.post("/api/v1/me/logout");
    } catch (error) {
      // Una sesión que ya terminó (401) es justo lo que se pedía: se sigue como visitante.
      if (error instanceof AppError && error.status === 401) return;
      throw error;
    }
  }

  async createOrder(order: OrderRequest): Promise<CreatedOrder> {
    const { data } = await this.http.post<CreateOrderResponse>(
      "/api/v1/orders",
      toCreateOrderRequest(order),
    );
    return toCreatedOrder(data);
  }

  async getCurrentOrder(): Promise<CurrentOrder | null> {
    try {
      const { data, status } =
        await this.http.get<CheckoutStatusResponse>("/api/v1/checkout/order");
      // Sin cookie nxf_checkout (todavía no hay orden, es otro navegador o la cookie ya venció a
      // las 2 h) la API responde 204 sin cuerpo (back #244).
      if (status === 204) return null;
      return toCurrentOrder(data);
    } catch (error) {
      // Con una cookie que no corresponde a ninguna orden la API responde 404 NOT_FOUND. Un 404 sin ese código (p. ej. el proxy mal configurado) no es "no hay orden"
      // y se deja pasar.
      if (error instanceof AppError && error.code === "NOT_FOUND") return null;
      throw error;
    }
  }

  async startSession(): Promise<void> {
    try {
      await this.http.post("/api/v1/checkout/session");
    } catch (error) {
      // Si la cookie nxf_checkout ya venció entre la consulta y el toque (404 NOT_FOUND), para la
      // persona es lo mismo que una orden que no permite abrir sesión: que entre con su código.
      if (error instanceof AppError && error.code === "NOT_FOUND") {
        throw new AppError("CHECKOUT_SESSION_NOT_ALLOWED", 409);
      }
      throw error;
    }
  }
}
