import type { AxiosInstance } from "axios";

import { isPurchaseLevel } from "@/shared/domain/purchase-levels";
import type { components, operations } from "@/shared/infrastructure/api/schema";

import type { OrdersPage, OrdersRepository, ProductOption } from "../application/ports";
import { isOrderStatus, type OrderDetail, type OrderSummary } from "../domain/order";
import type { ReconcileResult, VoidKind, VoidResult } from "../domain/order-actions";
import type { OrderFilters } from "../domain/order-filters";

type Schemas = components["schemas"];
type ListParams = NonNullable<
  operations["list_orders_api_v1_admin_orders_get"]["parameters"]["query"]
>;

export function toOrderSummary(data: Schemas["OrderSummarySchema"]): OrderSummary {
  return {
    id: data.id,
    reference: data.reference,
    status: isOrderStatus(data.status) ? data.status : null,
    product: data.product,
    name: data.name,
    email: data.email,
    whatsapp: data.whatsapp,
    amountCop: data.amount_cop,
    creditCop: data.credit_cop,
    // Un nivel que el front no conoce se muestra como sin nivel.
    level: isPurchaseLevel(data.level) ? data.level : null,
    levelDiscountCop: data.level_discount_cop,
    amountMismatch: data.amount_mismatch,
    paymentLink: data.payment_link,
    createdAt: data.created_at,
    approvedAt: data.approved_at,
  };
}

export function toOrderDetail(data: Schemas["OrderDetailResponse"]): OrderDetail {
  return {
    ...toOrderSummary(data),
    acceptedTermsVersion: data.accepted_terms_version,
    accessDays: data.access_days,
    createdKey: data.created_key,
    accessEmailSentAt: data.access_email_sent_at,
    paymentLinkUrl: data.payment_link_url,
    paymentLinkExpiresAt: data.payment_link_expires_at,
    voidReason: data.void_reason,
    voidedAt: data.voided_at,
    key: data.key ? { id: data.key.id, publicId: data.key.public_id, name: data.key.name } : null,
    entitlements: data.entitlements.map((entitlement) => ({
      id: entitlement.id,
      type: entitlement.type,
      planName: entitlement.plan?.name ?? null,
      startsAt: entitlement.starts_at,
      endsAt: entitlement.ends_at,
      revoked: entitlement.revoked,
    })),
    wompiEvents: data.wompi_events.map((event) => ({
      id: event.id,
      receivedAt: event.received_at,
      checksumOk: event.checksum_ok,
      processed: event.processed,
      event: event.event,
      source: event.source,
      transactionId: event.transaction_id,
      status: event.status,
      amountCop: event.amount_cop,
      paymentMethodType: event.payment_method_type,
      payload: event.payload,
    })),
    wompiEventsTotal: data.wompi_events_total,
  };
}

// Panel de admin: la cookie nxf_admin viaja por el proxy /api/v1 (guía front §5.4). Las órdenes
// traen correos y WhatsApp de alumnos: este adaptador no registra nada de ellas.
export class HttpOrdersRepository implements OrdersRepository {
  constructor(private readonly http: AxiosInstance) {}

  async list(filters: OrderFilters, pageSize: number): Promise<OrdersPage> {
    const params: ListParams = { page: filters.page, page_size: pageSize };
    if (filters.q) params.q = filters.q;
    if (filters.status) params.status = filters.status;
    if (filters.productId) params.product = filters.productId;
    if (filters.from) params.from = filters.from;
    if (filters.to) params.to = filters.to;
    const { data } = await this.http.get<Schemas["OrderPageResponse"]>("/api/v1/admin/orders", {
      params,
    });
    return {
      items: data.items.map(toOrderSummary),
      total: data.total,
      page: data.page,
      pageSize: data.page_size,
    };
  }

  async get(id: string): Promise<OrderDetail> {
    const { data } = await this.http.get<Schemas["OrderDetailResponse"]>(
      `/api/v1/admin/orders/${encodeURIComponent(id)}`,
    );
    return toOrderDetail(data);
  }

  async products(): Promise<ProductOption[]> {
    const { data } =
      await this.http.get<Schemas["AdminProductResponse"][]>("/api/v1/admin/products");
    return data.map((product) => ({ id: product.id, name: product.name }));
  }

  async void(id: string, input: { status: VoidKind; reason: string }): Promise<VoidResult> {
    const body: Schemas["VoidOrderRequest"] = input;
    const { data } = await this.http.post<Schemas["VoidOrderResponse"]>(
      `/api/v1/admin/orders/${encodeURIComponent(id)}/void`,
      body,
    );
    return {
      order: toOrderDetail(data.order),
      revokedEntitlements: data.revoked_entitlements,
      movedEntitlements: data.moved_entitlements,
      returnedCreditCop: data.returned_credit_cop,
      cancelledCredits: data.cancelled_credits.map((credit) => ({
        id: credit.id,
        kind: credit.kind,
        amountCop: credit.amount_cop,
        state: credit.state,
        usedBy: credit.used_by,
      })),
    };
  }

  async reconcile(id: string): Promise<ReconcileResult> {
    const { data } = await this.http.post<Schemas["ReconcileOrderResponse"]>(
      `/api/v1/admin/orders/${encodeURIComponent(id)}/reconcile`,
    );
    return {
      order: toOrderDetail(data.order),
      wompi: data.wompi
        ? {
            transactionId: data.wompi.transaction_id,
            status: data.wompi.status,
            amountCop: data.wompi.amount_cop,
          }
        : null,
      changed: data.changed,
      needsReview: data.needs_review,
    };
  }
}
