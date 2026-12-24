import type {
  OrdersPage,
  OrdersRepository,
  ProductOption,
} from "@/features/admin/orders/application/ports";
import type { OrderDetail, OrderSummary } from "@/features/admin/orders/domain/order";
import type {
  ReconcileResult,
  VoidKind,
  VoidResult,
} from "@/features/admin/orders/domain/order-actions";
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
    level: null,
    levelDiscountCop: 0,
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

type Errors = {
  list?: (Error | undefined)[];
  get?: (Error | undefined)[];
  products?: Error;
  void?: (Error | undefined)[];
  reconcile?: (Error | undefined)[];
};

/** Lo que responde la anulación si la prueba no da otro: revoca los accesos de la orden. */
type VoidExtras = Omit<VoidResult, "order">;

/**
 * Órdenes en memoria. Filtra y pagina como la API (`q` contiene en referencia, correo o nombre).
 * `errors.<método>[n]` hace fallar la llamada n. `void` y `reconcile` cambian la orden guardada
 * como la API (la anulada queda `voided`/`refunded`; la conciliada, con `reconcileWith`).
 */
export class FakeOrdersRepository implements OrdersRepository {
  readonly listCalls: { filters: OrderFilters; pageSize: number }[] = [];
  readonly getCalls: string[] = [];
  readonly voidCalls: { id: string; status: VoidKind; reason: string }[] = [];
  readonly reconcileCalls: string[] = [];
  protected readonly orders: OrderDetail[];
  private readonly productOptions: ProductOption[];
  protected readonly errors: Errors;

  private readonly voidExtras: Partial<VoidExtras>;
  private readonly reconcileWith: Omit<ReconcileResult, "order"> & {
    status?: OrderDetail["status"];
  };

  constructor({
    orders = [],
    products = [{ id: BOX_PRODUCT.id, name: BOX_PRODUCT.name }],
    errors = {},
    voidExtras = {},
    reconcileWith = { wompi: null, changed: false, needsReview: false },
  }: {
    orders?: OrderDetail[];
    products?: ProductOption[];
    errors?: Errors;
    voidExtras?: Partial<VoidExtras>;
    reconcileWith?: Omit<ReconcileResult, "order"> & { status?: OrderDetail["status"] };
  } = {}) {
    this.orders = [...orders];
    this.productOptions = products;
    this.errors = errors;
    this.voidExtras = voidExtras;
    this.reconcileWith = reconcileWith;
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

  async void(id: string, input: { status: VoidKind; reason: string }): Promise<VoidResult> {
    const error = this.errors.void?.[this.voidCalls.length];
    this.voidCalls.push({ id, ...input });
    if (error) throw error;
    const order = this.replace(id, (o) => ({
      ...o,
      status: input.status,
      voidReason: input.reason,
      voidedAt: "2026-12-09T15:00:00Z",
      entitlements: o.entitlements.map((e) => ({ ...e, revoked: true })),
    }));
    return {
      order,
      revokedEntitlements: order.entitlements.length,
      movedEntitlements: 0,
      returnedCreditCop: 0,
      cancelledCredits: [],
      ...this.voidExtras,
    };
  }

  async reconcile(id: string): Promise<ReconcileResult> {
    const error = this.errors.reconcile?.[this.reconcileCalls.length];
    this.reconcileCalls.push(id);
    if (error) throw error;
    const { status, ...result } = this.reconcileWith;
    const order = this.replace(id, (o) => (status ? { ...o, status } : o));
    return { order, ...result };
  }

  /** Otra persona cambió la orden (para probar el 409): las lecturas siguientes la ven así. */
  changeElsewhere(id: string, change: Partial<OrderDetail>) {
    this.replace(id, (o) => ({ ...o, ...change }));
  }

  private replace(id: string, change: (order: OrderDetail) => OrderDetail): OrderDetail {
    const index = this.orders.findIndex((o) => o.id === id);
    if (index < 0) throw new AppError("NOT_FOUND", 404);
    const next = change(this.orders[index]!);
    this.orders[index] = next;
    return next;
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
    level: order.level,
    levelDiscountCop: order.levelDiscountCop,
    amountMismatch: order.amountMismatch,
    paymentLink: order.paymentLink,
    createdAt: order.createdAt,
    approvedAt: order.approvedAt,
  };
}
