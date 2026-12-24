import type { KeySearchQuery, KeysRepository } from "@/features/admin/keys/application/ports";
import type { KeyDetail, KeyPage, KeySummary } from "@/features/admin/keys/domain/key";
import type {
  ContactChanges,
  CourtesyInput,
  PlanOption,
  RegenerateResult,
} from "@/features/admin/keys/domain/key-actions";
import { AppError } from "@/shared/domain/errors";

/** Como un detalle real de `GET /admin/keys/{id}`: Laura, con Boxeo vigente y sin nada más. */
export function sampleKey(overrides: Partial<KeyDetail> = {}): KeyDetail {
  return {
    id: "3ca7407f-9a1a-4e99-be2a-dcab4644f966",
    publicId: "FRLAU2",
    name: "Laura Gómez",
    email: "laura@correo.com",
    whatsapp: "+573001112233",
    createdAt: "2026-11-29T14:00:00Z",
    active: true,
    expiresAt: "2027-12-01T05:00:00Z",
    entitlements: [
      {
        id: "e-box",
        type: "plan",
        plan: { id: "p-box", slug: "boxeo", name: "Boxeo", isCustom: false },
        order: { id: "db5430e7-f211-42df-ba16-b74e181b9b20", reference: "NXF-ABAHT4" },
        startsAt: "2026-12-01T05:00:00Z",
        endsAt: "2027-12-01T05:00:00Z",
        revoked: false,
        active: true,
        level: "basic",
        awaitingAuthorizationSince: null,
      },
    ],
    sessions: [],
    orders: [],
    ordersTruncated: false,
    credits: [],
    questionnaire: null,
    ...overrides,
  };
}

const toSummary = ({
  id,
  publicId,
  name,
  email,
  whatsapp,
  createdAt,
  active,
  expiresAt,
}: KeyDetail): KeySummary => ({
  id,
  publicId,
  name,
  email,
  whatsapp,
  createdAt,
  active,
  expiresAt,
});

/** El cuerpo del código sin prefijo, espacios ni guiones, para compararlo. */
const codeBody = (text: string) =>
  text
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/^NXF(?=.{8}$)/, "");

type Method =
  | "search"
  | "get"
  | "updateContact"
  | "resendCode"
  | "regenerateCode"
  | "closeSessions"
  | "grantCourtesy"
  | "updateEntitlement"
  | "plans";
type Errors = Partial<Record<Method, (Error | undefined)[]>>;

export const SAMPLE_PLANS: PlanOption[] = [
  { id: "p-box", name: "Boxeo", isCustom: false, keyId: null },
  { id: "p-run", name: "Running", isCustom: false, keyId: null },
  {
    id: "p-laura",
    name: "Plan de Laura",
    isCustom: true,
    keyId: "3ca7407f-9a1a-4e99-be2a-dcab4644f966",
  },
  { id: "p-marta", name: "Plan de Marta", isCustom: true, keyId: "k-marta" },
];

/** El día siguiente a `YYYY-MM-DD` a medianoche de Colombia, como guarda la API un `until`. */
const endOfDay = (day: string) => {
  const next = new Date(`${day}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return `${next.toISOString().slice(0, 10)}T05:00:00Z`;
};

/**
 * Llaves en memoria. `codes` dice el código de cada llave (por id): buscarlo, con o sin guiones,
 * da esa llave sola y `byCode`, como la API. Si no, busca en nombre, correo y `public_id`.
 * `errors.<método>[n]` hace fallar la llamada n. Las acciones cambian la llave guardada como la API.
 */
export class FakeKeysRepository implements KeysRepository {
  readonly searchCalls: { query: KeySearchQuery; pageSize: number }[] = [];
  readonly getCalls: string[] = [];
  readonly calls: { method: Method; args: unknown[] }[] = [];
  private readonly keys: KeyDetail[];
  private readonly codes: Record<string, string>;
  private readonly errors: Errors;
  private readonly planOptions: PlanOption[];
  private readonly emailSent: boolean;

  constructor({
    keys = [],
    codes = {},
    errors = {},
    plans = SAMPLE_PLANS,
    emailSent = true,
  }: {
    keys?: KeyDetail[];
    codes?: Record<string, string>;
    errors?: Errors;
    plans?: PlanOption[];
    /** Si el correo del código regenerado sale. */
    emailSent?: boolean;
  } = {}) {
    this.keys = [...keys];
    this.codes = codes;
    this.errors = errors;
    this.planOptions = plans;
    this.emailSent = emailSent;
  }

  /** Las llamadas a un método de acción, en orden. */
  callsTo(method: Method) {
    return this.calls.filter((call) => call.method === method).map((call) => call.args);
  }

  private record(method: Method, args: unknown[]) {
    const error = this.errors[method]?.[this.callsTo(method).length];
    this.calls.push({ method, args });
    if (error) throw error;
  }

  private find(id: string): KeyDetail {
    const key = this.keys.find((k) => k.id === id);
    if (!key) throw new AppError("NOT_FOUND", 404);
    return key;
  }

  private replace(id: string, change: (key: KeyDetail) => KeyDetail): KeyDetail {
    const index = this.keys.findIndex((k) => k.id === id);
    if (index < 0) throw new AppError("NOT_FOUND", 404);
    const next = change(this.keys[index]!);
    this.keys[index] = next;
    return next;
  }

  async updateContact(id: string, changes: ContactChanges): Promise<KeySummary> {
    this.record("updateContact", [id, changes]);
    const owner = this.keys.find((k) => k.email === changes.email && k.id !== id);
    if (owner) throw new AppError("EMAIL_TAKEN", 409, undefined, { key_id: owner.id });
    return toSummary(this.replace(id, (key) => ({ ...key, ...changes })));
  }

  async resendCode(id: string): Promise<{ email: string }> {
    this.record("resendCode", [id]);
    return { email: this.find(id).email };
  }

  async regenerateCode(id: string): Promise<RegenerateResult> {
    this.record("regenerateCode", [id]);
    const before = this.find(id);
    this.replace(id, (key) => ({ ...key, sessions: [] }));
    return {
      email: before.email,
      emailSent: this.emailSent,
      revokedSessions: before.sessions.length,
    };
  }

  async closeSessions(id: string, sessionId?: string): Promise<number> {
    this.record("closeSessions", sessionId ? [id, sessionId] : [id]);
    const before = this.find(id).sessions;
    const after = sessionId ? before.filter((s) => s.id !== sessionId) : [];
    this.replace(id, (key) => ({ ...key, sessions: after }));
    return before.length - after.length;
  }

  async grantCourtesy(id: string, input: CourtesyInput): Promise<KeyDetail> {
    this.record("grantCourtesy", [id, input]);
    if (input.type === "plan" && input.plan && !input.plan.isCustom && !input.level) {
      throw new AppError("LEVEL_UNAVAILABLE", 422);
    }
    const plan = this.planOptions.find((p) => p.id === input.plan?.id);
    const ends = new Date("2026-12-09T15:00:00Z");
    ends.setUTCDate(ends.getUTCDate() + input.days);
    return this.replace(id, (key) => ({
      ...key,
      active: true,
      entitlements: [
        ...key.entitlements,
        {
          id: `e-cortesia-${key.entitlements.length}`,
          type: input.type,
          plan: plan
            ? { id: plan.id, slug: plan.id, name: plan.name, isCustom: plan.isCustom }
            : null,
          order: null,
          startsAt: "2026-12-09T15:00:00Z",
          endsAt: ends.toISOString(),
          revoked: false,
          active: true,
          level: input.level,
          awaitingAuthorizationSince: null,
        },
      ],
    }));
  }

  async updateEntitlement(
    entitlementId: string,
    change: { until: string } | { revoked: true },
  ): Promise<KeyDetail> {
    this.record("updateEntitlement", [entitlementId, change]);
    const key = this.keys.find((k) => k.entitlements.some((e) => e.id === entitlementId));
    if (!key) throw new AppError("NOT_FOUND", 404);
    const current = key.entitlements.find((e) => e.id === entitlementId)!;
    if (current.revoked) throw new AppError("ENTITLEMENT_REVOKED", 409);
    return this.replace(key.id, (k) => ({
      ...k,
      entitlements: k.entitlements.map((e) =>
        e.id !== entitlementId
          ? e
          : "until" in change
            ? { ...e, endsAt: endOfDay(change.until) }
            : { ...e, revoked: true, active: false },
      ),
    }));
  }

  async plans(): Promise<PlanOption[]> {
    this.record("plans", []);
    return this.planOptions;
  }

  async search(query: KeySearchQuery, pageSize: number): Promise<KeyPage> {
    const error = this.errors.search?.[this.searchCalls.length];
    this.searchCalls.push({ query, pageSize });
    if (error) throw error;
    const byCodeId =
      query.q === ""
        ? undefined
        : Object.entries(this.codes).find(([, code]) => codeBody(code) === codeBody(query.q))?.[0];
    const byCode = byCodeId !== undefined;
    const needle = query.q.toLocaleLowerCase("es");
    const found = byCode
      ? this.keys.filter((key) => key.id === byCodeId)
      : this.keys.filter((key) =>
          [key.name, key.email, key.publicId].some((field) =>
            field.toLocaleLowerCase("es").includes(needle),
          ),
        );
    const start = (query.page - 1) * pageSize;
    return {
      items: found.slice(start, start + pageSize).map(toSummary),
      total: found.length,
      page: query.page,
      pageSize,
      byCode,
    };
  }

  async get(id: string): Promise<KeyDetail> {
    const error = this.errors.get?.[this.getCalls.length];
    this.getCalls.push(id);
    if (error) throw error;
    const key = this.keys.find((k) => k.id === id);
    if (!key) throw new AppError("NOT_FOUND", 404);
    return key;
  }
}
