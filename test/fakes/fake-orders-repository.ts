import type {
  OrdersPage,
  OrdersRepository,
  ProductOption,
} from "@/features/admin/orders/application/ports";
import type { OrderDetail, OrderSummary } from "@/features/admin/orders/domain/order";
import type { OrderFilters } from "@/features/admin/orders/domain/order-filters";
import { AppError } from "@/shared/domain/errors";

export const BOX_PRODUCT = {
  id: "52bf697b-c12e-4284-a631-881fa3a088a2",
  slug: "plan-boxeo",
  name: "Plan Boxeo",
  type: "plan",
};

/** Como un ítem real de `GET /admin/orders`: una compra aprobada del plan de Boxeo. */
export function sampleOrder(overrides: Partial<OrderDetail> = {}): OrderDetail {
  return {
    id: "db5430e7-f211-42df-ba16-b74e181b9b20",
    reference: "NXF-ABAHT4",
    status: "approved",
    product: BOX_PRODUCT,
    name: "Laura Gómez",
    email: "laura@correo.com",
    whatsapp: "+573001112233",
    amountCop: 160000,
    creditCop: 0,
    amountMismatch: false,
    paymentLink: false,
    createdAt: "2026-12-08T19:28:00Z",
    approvedAt: "2026-12-08T19:30:00Z",
    acceptedTermsVersion: "2026-10",
    accessDays: 365,
    createdKey: true,
    accessEmailSentAt: "2026-12-08T19:30:02Z",
    paymentLinkUrl: null,
    paymentLinkExpiresAt: null,
    voidReason: null,
    voidedAt: null,
    key: { id: "3ca7407f-9a1a-4e99-be2a-dcab4644f966", publicId: "FRLAU2", name: "Laura Gómez" },
    entitlements: [
      {
        id: "e-1",
        type: "plan",
        planName: "Boxeo",
        startsAt: "2026-12-08T19:30:00Z",
        endsAt: "2027-12-08T19:30:00Z",
        revoked: false,
      },
    ],
    wompiEvents: [
      {
        id: "w-1",
        receivedAt: "2026-12-08T19:30:01Z",
        checksumOk: true,
        processed: true,
        event: "transaction.updated",
        source: null,
        transactionId: "1234-1796786223-55555",
        status: "APPROVED",
        amountCop: 160000,
        paymentMethodType: "CARD",
        payload: { event: "transaction.updated" },
      },
    ],
    wompiEventsTotal: 1,
    ...overrides,
  };
}

type Errors = { list?: (Error | undefined)[]; get?: (Error | undefined)[]; products?: Error };

/**
 * Órdenes en memoria. Filtra y pagina como la API (`q` contiene en referencia, correo o nombre).
 * `errors.list[n]` / `errors.get[n]` hacen fallar la llamada n.
 */
export class FakeOrdersRepository implements OrdersRepository {
  readonly listCalls: { filters: OrderFilters; pageSize: number }[] = [];
  readonly getCalls: string[] = [];
  protected readonly orders: OrderDetail[];
  private readonly productOptions: ProductOption[];
  protected readonly errors: Errors;

  constructor({
    orders = [],
    products = [{ id: BOX_PRODUCT.id, name: BOX_PRODUCT.name }],
    errors = {},
  }: { orders?: OrderDetail[]; products?: ProductOption[]; errors?: Errors } = {}) {
    this.orders = orders;
    this.productOptions = products;
    this.errors = errors;
  }

  async list(filters: OrderFilters, pageSize: number): Promise<OrdersPage> {
    const error = this.errors.list?.[this.listCalls.length];
    this.listCalls.push({ filters: { ...filters }, pageSize });
    if (error) throw error;
    const q = filters.q.toLowerCase();
    const found = this.orders.filter(
      (o) =>
        [o.reference, o.email, o.name ?? ""].some((v) => v.toLowerCase().includes(q)) &&
        (!filters.status || o.status === filters.status) &&
        (!filters.productId || o.product?.id === filters.productId),
    );
    const start = (filters.page - 1) * pageSize;
    return {
      items: found.slice(start, start + pageSize).map(toSummary),
      total: found.length,
      page: filters.page,
      pageSize,
    };
  }

  async get(id: string): Promise<OrderDetail> {
    const error = this.errors.get?.[this.getCalls.length];
    this.getCalls.push(id);
    if (error) throw error;
    const order = this.orders.find((o) => o.id === id);
    if (!order) throw new AppError("NOT_FOUND", 404);
    return order;
  }

  async products(): Promise<ProductOption[]> {
    if (this.errors.products) throw this.errors.products;
    return this.productOptions;
  }
}

function toSummary(order: OrderDetail): OrderSummary {
  return {
    id: order.id,
    reference: order.reference,
    status: order.status,
    product: order.product,
    name: order.name,
    email: order.email,
    whatsapp: order.whatsapp,
    amountCop: order.amountCop,
    creditCop: order.creditCop,
    amountMismatch: order.amountMismatch,
    paymentLink: order.paymentLink,
    createdAt: order.createdAt,
    approvedAt: order.approvedAt,
  };
}
