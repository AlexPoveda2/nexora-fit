import { purchaseLevelLabel, type PurchaseLevel } from "@/shared/domain/purchase-levels";

// Alumnos del panel (planeación §10, contrato §10.7): buscar una llave y ver lo que soporte necesita
// para atenderla. El código de acceso nunca llega aquí: la API no lo devuelve.

/** Una llave en el buscador (`POST /admin/keys/search`). */
export type KeySummary = {
  id: string;
  /** El ID corto que el alumno le manda a Sam por WhatsApp. No es el código. */
  publicId: string;
  name: string;
  email: string;
  whatsapp: string | null;
  createdAt: string | null;
  /** Tiene un acceso vigente hoy o una renovación en cola. */
  active: boolean;
  /** Fin del último acceso (o cuándo venció); `null` si nunca tuvo uno. */
  expiresAt: string | null;
};

export type KeyPage = {
  items: KeySummary[];
  total: number;
  page: number;
  pageSize: number;
  /** Se buscó un código de acceso y es de esta llave (el único resultado). */
  byCode: boolean;
};

export type OrderRef = { id: string; reference: string };

export type KeyEntitlement = {
  id: string;
  /** `plan` o `direct_access`. */
  type: string;
  /** `null` en el acceso directo. */
  plan: { id: string; slug: string; name: string; isCustom: boolean } | null;
  /** `null` en una cortesía. */
  order: OrderRef | null;
  startsAt: string;
  endsAt: string;
  revoked: boolean;
  /** Rige hoy. */
  active: boolean;
  /**
   * El nivel que da (politicas.md `NIV-1`). `null`: todos, en lo vendido antes de los niveles
   * (`NIV-6`), un personalizado o el acceso directo.
   */
  level: PurchaseLevel | null;
  /**
   * Plan personalizado pagado que espera a que Sam lo autorice (politicas.md `PER-3`): desde
   * cuándo. Mientras tanto no da acceso y sus fechas son provisionales.
   */
  awaitingAuthorizationSince: string | null;
};

export type KeySession = {
  id: string;
  /** El User-Agent con el que entró. */
  device: string;
  ip: string;
  createdAt: string;
  lastUsedAt: string;
};

export type KeyOrder = {
  id: string;
  reference: string;
  /** Crudo de la API: la UI lo muestra con la insignia de Ventas. */
  status: string;
  productName: string | null;
  amountCop: number;
  createdAt: string;
  approvedAt: string | null;
};

export type KeyCredit = {
  id: string;
  kind: string;
  amountCop: number;
  expiresAt: string;
  state: string;
  /** La orden que lo generó. */
  origin: OrderRef | null;
  /** La orden que lo descontó (pendiente si `reserved`, pagada si `consumed`). */
  usedBy: OrderRef | null;
};

/** El cuestionario del acceso directo (mismo formato que `GET /me/questionnaire`). */
export type KeyQuestionnaire = {
  goal: string;
  sports: string[];
  level: "basic" | "intermediate" | "advanced";
  daysAvailable: number;
  injuries: string | null;
  equipment: string[];
  age: number;
  submittedAt: string;
  updatedAt: string;
};

export type KeyDetail = KeySummary & {
  entitlements: KeyEntitlement[];
  sessions: KeySession[];
  orders: KeyOrder[];
  /** Hay más órdenes que las que vinieron: se ven todas en Ventas, buscando por el correo. */
  ordersTruncated: boolean;
  credits: KeyCredit[];
  /** Datos de salud: no van a logs ni analítica. `null` si no lo ha enviado. */
  questionnaire: KeyQuestionnaire | null;
};

type Tone = "neutral" | "success" | "warning" | "danger";

/** Cómo está un acceso hoy. «Programado» es una renovación o cortesía en cola. */
export type EntitlementState = "awaiting" | "active" | "scheduled" | "expired" | "revoked";

export const ENTITLEMENT_STATE_LABEL: Record<EntitlementState, string> = {
  awaiting: "Por autorizar",
  active: "Vigente",
  scheduled: "Programado",
  expired: "Vencido",
  revoked: "Revocado",
};

export const ENTITLEMENT_STATE_TONE: Record<EntitlementState, Tone> = {
  awaiting: "warning",
  active: "success",
  scheduled: "warning",
  expired: "neutral",
  revoked: "neutral",
};

/** `now` lo pasa quien llama (el dominio no lee el reloj). */
export function entitlementState(entitlement: KeyEntitlement, now: Date): EntitlementState {
  if (entitlement.revoked) return "revoked";
  if (entitlement.awaitingAuthorizationSince) return "awaiting";
  if (entitlement.active) return "active";
  return new Date(entitlement.startsAt).getTime() > now.getTime() ? "scheduled" : "expired";
}

const STATE_ORDER: Record<EntitlementState, number> = {
  awaiting: 0,
  active: 0,
  scheduled: 1,
  expired: 2,
  revoked: 3,
};

/** Primero lo que rige, luego lo que viene y al final lo pasado; dentro, por fecha de inicio. */
export function sortEntitlements(
  entitlements: readonly KeyEntitlement[],
  now: Date,
): KeyEntitlement[] {
  return [...entitlements].sort(
    (a, b) =>
      STATE_ORDER[entitlementState(a, now)] - STATE_ORDER[entitlementState(b, now)] ||
      a.startsAt.localeCompare(b.startsAt),
  );
}

/** «Boxeo», «Acceso directo» o el nombre del plan personalizado. */
export function entitlementName(entitlement: KeyEntitlement): string {
  if (entitlement.plan) return entitlement.plan.name;
  return entitlement.type === "direct_access" ? "Acceso directo" : "Acceso";
}

/**
 * El nivel de un acceso en palabras: «Básico» o «Intermedio»; «Todos los niveles» en un plan
 * estándar sin nivel (comprado antes de los niveles, `NIV-6`); `null` en un personalizado o el
 * acceso directo, que no tienen niveles para elegir.
 */
export function entitlementLevelText(
  entitlement: Pick<KeyEntitlement, "level" | "plan">,
): string | null {
  if (entitlement.level) return purchaseLevelLabel(entitlement.level);
  return entitlement.plan && !entitlement.plan.isCustom ? "Todos los niveles" : null;
}

/**
 * El nivel de una orden del alumno, sacado de los accesos que dio (el detalle no lo trae en
 * `orders`): `null` si no dio accesos con nivel (pendiente, rechazada, acceso directo o de antes
 * de los niveles).
 */
export function orderLevel(
  orderId: string,
  entitlements: readonly Pick<KeyEntitlement, "order" | "level">[],
): PurchaseLevel | null {
  return entitlements.find((e) => e.order?.id === orderId && e.level)?.level ?? null;
}

/** «Con acceso» también si lo que tiene es una renovación en cola. */
export const keyStatusText = (key: Pick<KeySummary, "active">) =>
  key.active ? "Con acceso" : "Sin acceso";

const CREDIT_KIND_LABEL: Record<string, string> = {
  pack_upgrade: "Mejora al pack",
  direct_access: "Acceso directo",
};

/** Para qué sirve el crédito; uno que el front no conoce sale como «Crédito». */
export const creditKindText = (kind: string) => CREDIT_KIND_LABEL[kind] ?? "Crédito";

const CREDIT_STATE: Record<string, { label: string; tone: Tone }> = {
  available: { label: "Disponible", tone: "success" },
  reserved: { label: "Reservado", tone: "warning" },
  consumed: { label: "Usado", tone: "neutral" },
  expired: { label: "Vencido", tone: "neutral" },
  cancelled: { label: "Cancelado", tone: "neutral" },
};

/** Estado del crédito en palabras; uno que el front no conoce, «Estado desconocido». */
export const creditState = (state: string): { label: string; tone: Tone } =>
  CREDIT_STATE[state] ?? { label: "Estado desconocido", tone: "neutral" };

// El orden importa: Edge y Opera dicen también «Chrome», y Chrome dice también «Safari».
const BROWSERS: [RegExp, string][] = [
  [/Edg(A|iOS)?\//, "Edge"],
  [/OPR\/|Opera/, "Opera"],
  [/SamsungBrowser\//, "Samsung Internet"],
  [/CriOS\/|Chrome\//, "Chrome"],
  [/FxiOS\/|Firefox\//, "Firefox"],
  [/Safari\//, "Safari"],
];

// Android dice también «Linux», y el iPad moderno se presenta como Mac.
const SYSTEMS: [RegExp, string][] = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/CrOS/, "ChromeOS"],
  [/Mac OS X|Macintosh/, "Mac"],
  [/Linux/, "Linux"],
];

/** «Chrome en Android» a partir del User-Agent; si no se reconoce, «Dispositivo desconocido». */
export function deviceText(userAgent: string): string {
  const browser = BROWSERS.find(([pattern]) => pattern.test(userAgent))?.[1];
  const system = SYSTEMS.find(([pattern]) => pattern.test(userAgent))?.[1];
  if (browser && system) return `${browser} en ${system}`;
  return browser ?? system ?? "Dispositivo desconocido";
}

export const KEYS_PAGE_SIZE = 20;
/** Tope del texto de búsqueda de la API (`KeySearchRequest.q`). */
export const KEY_SEARCH_MAX_LENGTH = 160;

/** «21–37 de 37»; `null` si la página vino vacía. */
export function pageRange(page: number, pageSize: number, itemsOnPage: number, total: number) {
  if (itemsOnPage === 0) return null;
  const from = (page - 1) * pageSize + 1;
  return { from, to: from + itemsOnPage - 1, total };
}

export const pageCount = (total: number, pageSize: number) =>
  Math.max(1, Math.ceil(total / pageSize));
