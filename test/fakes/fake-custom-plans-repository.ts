import type { CustomPlansRepository } from "@/features/admin/custom-plans/application/ports";
import type {
  CustomPlan,
  NewCustomPlan,
  StudentMatches,
  StudentOption,
} from "@/features/admin/custom-plans/domain/custom-plan";
import { AppError } from "@/shared/domain/errors";

export const STUDENTS: StudentOption[] = [
  {
    keyId: "1c9a6c1e-0a54-4f7e-9b51-8a1e9f0f6b21",
    publicId: "A7K4Q9",
    name: "Laura Gómez",
    email: "laura@correo.com",
    active: true,
  },
  {
    keyId: "5d2e2a90-3b6c-4f18-a3f1-4d1f3b0b9c11",
    publicId: "P3DR0X",
    name: "Pedro Ruiz",
    email: "pedro@correo.com",
    active: false,
  },
];

/** Pagado y esperando a que Sam lo autorice desde `awaitingSince` (politicas.md `PER-3`). */
export function awaitingCustomPlan(overrides: Partial<CustomPlan> = {}): CustomPlan {
  return sampleCustomPlan({
    paymentStatus: "approved",
    paymentLinkUrl: null,
    paymentLinkExpiresAt: null,
    accessStatus: "awaiting_authorization",
    awaitingSince: "2026-12-05T15:00:00Z",
    ...overrides,
  });
}

/** Como el 201 de la API para Laura: 400.000 con 80.000 de crédito del acceso directo. */
export function sampleCustomPlan(overrides: Partial<CustomPlan> = {}): CustomPlan {
  return {
    id: "9ac10434-a4c0-4cce-a771-06223e21af02",
    planSlug: "p-3h8k2q",
    name: "Calistenia + Running para Laura",
    published: false,
    accessDays: 365,
    student: {
      keyId: STUDENTS[0]!.keyId,
      publicId: "A7K4Q9",
      name: "Laura Gómez",
      email: "laura@correo.com",
    },
    orderReference: "NXF-Q2W8E4",
    paymentStatus: "pending",
    priceCop: 400_000,
    creditCop: 80_000,
    totalCop: 320_000,
    paymentLinkUrl: "https://checkout.wompi.co/l/abc123",
    paymentLinkExpiresAt: "2026-12-12T02:29:30Z",
    createdAt: "2026-12-09T02:29:30Z",
    accessStatus: null,
    awaitingSince: null,
    accessExpiresAt: null,
    renewal: false,
    ...overrides,
  };
}

type Method = keyof CustomPlansRepository;

/**
 * Planes personalizados en memoria. Busca en nombre, correo o `public_id` como la API; `credit`
 * es el crédito que descontaría para cualquier alumno. `renewLink` responde como la API: renueva un
 * link vencido o un plan pagado y autorizado (`PER-9`); si no, 409 con el motivo. `errors[método][n]` hace fallar la llamada n.
 */
export class FakeCustomPlansRepository implements CustomPlansRepository {
  readonly calls: { method: Method; args: unknown[] }[] = [];
  private readonly students: StudentOption[];
  private readonly credit: number;
  private readonly pageSize: number;
  private readonly errors: Partial<Record<Method, (Error | undefined)[]>>;
  private readonly counts: Partial<Record<Method, number>> = {};
  readonly plans: CustomPlan[];
  private links = 0;

  constructor({
    students = STUDENTS,
    credit = 80_000,
    pageSize = 8,
    plans = [],
    errors = {},
  }: {
    plans?: CustomPlan[];
    students?: StudentOption[];
    credit?: number;
    pageSize?: number;
    errors?: Partial<Record<Method, (Error | undefined)[]>>;
  } = {}) {
    this.students = students;
    this.credit = credit;
    this.pageSize = pageSize;
    this.plans = plans.map((plan) => ({ ...plan }));
    this.errors = errors;
  }

  callsTo(method: Method) {
    return this.calls.filter((call) => call.method === method).map((call) => call.args);
  }

  private track(method: Method, args: unknown[]) {
    const index = this.counts[method] ?? 0;
    this.counts[method] = index + 1;
    this.calls.push({ method, args });
    const error = this.errors[method]?.[index];
    if (error) throw error;
  }

  async searchStudents(q: string): Promise<StudentMatches> {
    this.track("searchStudents", [q]);
    const text = q.toLowerCase();
    const found = this.students.filter((s) =>
      [s.name, s.email, s.publicId].some((value) => value.toLowerCase().includes(text)),
    );
    return { items: found.slice(0, this.pageSize), total: found.length };
  }

  async create(input: NewCustomPlan): Promise<CustomPlan> {
    this.track("create", [{ ...input }]);
    const student = this.students.find((s) => s.keyId === input.keyId);
    if (!student) {
      throw new AppError("INVALID_CUSTOM_PLAN", 422, undefined, { field: "key_id" });
    }
    const credit = Math.min(this.credit, input.priceCop - 1_500);
    const plan = sampleCustomPlan({
      id: `plan-${this.plans.length + 1}`,
      name: input.name,
      student: {
        keyId: student.keyId,
        publicId: student.publicId,
        name: student.name,
        email: student.email,
      },
      priceCop: input.priceCop,
      creditCop: credit,
      totalCop: input.priceCop - credit,
    });
    this.plans.unshift(plan);
    return { ...plan };
  }

  async list(): Promise<CustomPlan[]> {
    this.track("list", []);
    return this.plans.map((plan) => ({ ...plan }));
  }

  /** Como la API: solo los que esperan, del que más lleva esperando al que menos. */
  async listAwaiting(): Promise<CustomPlan[]> {
    this.track("listAwaiting", []);
    return this.plans
      .filter((plan) => plan.accessStatus === "awaiting_authorization")
      .sort((a, b) => (a.awaitingSince ?? "").localeCompare(b.awaitingSince ?? ""))
      .map((plan) => ({ ...plan }));
  }

  /** Habilita el acceso (el mes empieza ahora); 409 si no hay un pago esperando, como la API. */
  async authorize(id: string): Promise<CustomPlan> {
    this.track("authorize", [id]);
    const plan = this.find(id);
    if (plan.accessStatus !== "awaiting_authorization") {
      throw new AppError("NOTHING_TO_AUTHORIZE", 409);
    }
    Object.assign(plan, {
      accessStatus: "active",
      awaitingSince: null,
      accessExpiresAt: "2027-01-11T15:00:00Z",
      published: true,
    } satisfies Partial<CustomPlan>);
    return { ...plan };
  }

  async get(id: string): Promise<CustomPlan> {
    this.track("get", [id]);
    return { ...this.find(id) };
  }

  async renewLink(id: string): Promise<CustomPlan> {
    this.track("renewLink", [id]);
    const plan = this.find(id);
    if (plan.paymentStatus === "approved" && plan.accessStatus !== "awaiting_authorization") {
      // Renovación (PER-9): precio completo; el crédito ya se usó en la primera compra.
      this.links += 1;
      Object.assign(plan, {
        paymentStatus: "pending",
        renewal: true,
        creditCop: 0,
        totalCop: plan.priceCop,
        orderReference: `NXF-RENEW${this.links}`,
        paymentLinkUrl: `https://checkout.wompi.co/l/renew${this.links}`,
        paymentLinkExpiresAt: "2026-12-15T02:29:30Z",
      } satisfies Partial<CustomPlan>);
      return { ...plan };
    }
    if (plan.paymentStatus !== "expired") {
      const reason = plan.paymentStatus === "approved" ? "awaiting_authorization" : "active";
      throw new AppError("PAYMENT_LINK_NOT_RENEWABLE", 409, undefined, { reason });
    }
    this.links += 1;
    Object.assign(plan, {
      paymentStatus: "pending",
      orderReference: `NXF-RENEW${this.links}`,
      paymentLinkUrl: `https://checkout.wompi.co/l/renew${this.links}`,
      paymentLinkExpiresAt: "2026-12-15T02:29:30Z",
    } satisfies Partial<CustomPlan>);
    return { ...plan };
  }

  private find(id: string): CustomPlan {
    const plan = this.plans.find((p) => p.id === id);
    if (!plan) throw new AppError("NOT_FOUND", 404);
    return plan;
  }
}
