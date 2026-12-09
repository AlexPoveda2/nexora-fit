import type { DirectAccessRepository } from "@/features/admin/direct-access/application/ports";
import type {
  DirectAccessBuyer,
  DirectAccessPage,
  DirectAccessQuery,
} from "@/features/admin/direct-access/domain/direct-access";

/** Como un ítem real de `GET /admin/direct-access`, con el cuestionario enviado. */
export function sampleBuyer(overrides: Partial<DirectAccessBuyer> = {}): DirectAccessBuyer {
  return {
    keyId: "1c9a6c1e-0a54-4f7e-9b51-8a1e9f0f6b21",
    publicId: "A7K4Q9",
    name: "Laura Gómez",
    email: "laura@correo.com",
    whatsapp: "+573001112233",
    active: true,
    expiresAt: "2027-01-08T02:29:26Z",
    daysLeft: 12,
    questionnaire: {
      goal: "Bajar de peso y aguantar 3 rounds",
      sports: ["BOX", "RUN"],
      level: "intermediate",
      daysAvailable: 4,
      injuries: "Rodilla derecha operada en 2024",
      equipment: ["Lazo", "Guantes y vendas"],
      age: 29,
      submittedAt: "2026-12-01T15:00:00Z",
      updatedAt: "2026-12-03T15:00:00Z",
    },
    ...overrides,
  };
}

/**
 * Compradores del acceso directo en memoria. Filtra y pagina como la API (`q` contiene en
 * `public_id`, nombre o correo, sin mayúsculas). `errors[n]` hace fallar la llamada n.
 */
export class FakeDirectAccessRepository implements DirectAccessRepository {
  readonly calls: { query: DirectAccessQuery; pageSize: number }[] = [];
  private readonly buyers: DirectAccessBuyer[];
  private readonly errors: (Error | undefined)[];

  constructor({
    buyers = [],
    errors = [],
  }: { buyers?: DirectAccessBuyer[]; errors?: (Error | undefined)[] } = {}) {
    this.buyers = buyers;
    this.errors = errors;
  }

  async list(query: DirectAccessQuery, pageSize: number): Promise<DirectAccessPage> {
    const error = this.errors[this.calls.length];
    this.calls.push({ query: { ...query }, pageSize });
    if (error) throw error;
    const q = query.q.toLowerCase();
    const found = this.buyers.filter(
      (b) =>
        [b.publicId, b.name, b.email].some((value) => value.toLowerCase().includes(q)) &&
        (query.active === "all" || b.active === (query.active === "active")),
    );
    const start = (query.page - 1) * pageSize;
    return {
      items: found.slice(start, start + pageSize),
      total: found.length,
      page: query.page,
      pageSize,
    };
  }
}
