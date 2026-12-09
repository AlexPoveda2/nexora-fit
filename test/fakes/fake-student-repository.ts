import type { StudentRepository } from "@/features/student/application/ports";
import type { Overview } from "@/features/student/domain/overview";

/** Como la llave de verificación de develop: dos planes, un personalizado y el acceso directo. */
export const sampleOverview: Overview = {
  student: { name: "Laura Gómez", publicId: "A7K4Q9" },
  customPlans: [{ slug: "p-3h8k2q", name: "Plan de Laura", expiresAt: "2027-06-27T05:00:00Z" }],
  ownedPlans: [
    {
      slug: "boxeo",
      name: "Boxeo",
      expiresAt: "2027-10-23T05:00:00Z",
      renewal: null,
      progress: { completedDays: 5, totalDays: 24 },
    },
    {
      slug: "calistenia",
      name: "Calistenia",
      expiresAt: "2027-11-02T05:00:00Z",
      renewal: null,
      progress: { completedDays: 0, totalDays: 28 },
    },
  ],
  lockedPlans: [
    {
      slug: "gimnasio",
      name: "Gimnasio",
      unlock: { productSlug: "plan-gimnasio", priceCop: 160_000 },
    },
    { slug: "running", name: "Running", unlock: null },
  ],
  packUpgrade: { productSlug: "pack-completo", totalCop: 240_000 },
  directAccess: { active: true, daysLeft: 21, questionnaireCompleted: false },
};

type Method = keyof StudentRepository;

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** Área del alumno en memoria. `errors[método][n]` hace fallar la llamada n (desde 0). */
export class FakeStudentRepository implements StudentRepository {
  readonly calls: { method: Method; args: unknown[] }[] = [];
  private readonly data: Overview;
  private readonly errors: Partial<Record<Method, (Error | undefined)[]>>;
  private readonly counts: Partial<Record<Method, number>> = {};

  constructor({
    overview = sampleOverview,
    errors = {},
  }: { overview?: Overview; errors?: Partial<Record<Method, (Error | undefined)[]>> } = {}) {
    this.data = clone(overview);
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

  async overview(): Promise<Overview> {
    this.track("overview", []);
    return clone(this.data);
  }
}
