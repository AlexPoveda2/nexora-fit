import type { KeySearchQuery, KeysRepository } from "@/features/admin/keys/application/ports";
import type { KeyDetail, KeyPage, KeySummary } from "@/features/admin/keys/domain/key";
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

type Errors = { search?: (Error | undefined)[]; get?: (Error | undefined)[] };

/**
 * Llaves en memoria. `codes` dice el código de cada llave (por id): buscarlo, con o sin guiones,
 * da esa llave sola y `byCode`, como la API. Si no, busca en nombre, correo y `public_id`.
 * `errors.<método>[n]` hace fallar la llamada n.
 */
export class FakeKeysRepository implements KeysRepository {
  readonly searchCalls: { query: KeySearchQuery; pageSize: number }[] = [];
  readonly getCalls: string[] = [];
  private readonly keys: KeyDetail[];
  private readonly codes: Record<string, string>;
  private readonly errors: Errors;

  constructor({
    keys = [],
    codes = {},
    errors = {},
  }: { keys?: KeyDetail[]; codes?: Record<string, string>; errors?: Errors } = {}) {
    this.keys = [...keys];
    this.codes = codes;
    this.errors = errors;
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
