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
    ...overrides,
  };
}

type Method = keyof CustomPlansRepository;

/**
 * Planes personalizados en memoria. Busca en nombre, correo o `public_id` como la API; `credit`
 * es el crédito que descontaría para cualquier alumno. `errors[método][n]` hace fallar la llamada n.
 */
export class FakeCustomPlansRepository implements CustomPlansRepository {
  readonly calls: { method: Method; args: unknown[] }[] = [];
  private readonly students: StudentOption[];
  private readonly credit: number;
  private readonly pageSize: number;
  private readonly errors: Partial<Record<Method, (Error | undefined)[]>>;
  private readonly counts: Partial<Record<Method, number>> = {};
  readonly plans: CustomPlan[] = [];

  constructor({
    students = STUDENTS,
    credit = 80_000,
    pageSize = 8,
    errors = {},
  }: {
    students?: StudentOption[];
    credit?: number;
    pageSize?: number;
    errors?: Partial<Record<Method, (Error | undefined)[]>>;
  } = {}) {
    this.students = students;
    this.credit = credit;
    this.pageSize = pageSize;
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
}
