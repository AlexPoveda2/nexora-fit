// Planes personalizados del panel (planeación §9.4, endpoints §10.2): Sam elige al alumno, escribe
// el nombre y el precio, y la API crea el plan vacío, descuenta el crédito del acceso directo y
// genera un link de pago de Wompi de un solo uso. Precio, crédito y total los calcula la API.

import { AppError } from "@/shared/domain/errors";

export type PaymentStatus = "pending" | "approved" | "declined" | "expired" | "voided" | "refunded";

const PAYMENT_STATUSES: readonly string[] = [
  "pending",
  "approved",
  "declined",
  "expired",
  "voided",
  "refunded",
];

export const isPaymentStatus = (value: string): value is PaymentStatus =>
  PAYMENT_STATUSES.includes(value);

/** Nombres fijos del estado del pago: la UI nunca muestra el valor crudo de la API. */
export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: "Pendiente de pago",
  approved: "Pagado",
  declined: "Rechazado",
  expired: "Link vencido",
  voided: "Anulado",
  refunded: "Reembolsado",
};

/**
 * El nombre del estado, contando la renovación (politicas.md `PER-9`): mientras el link de
 * renovación está por pagar, el alumno ya pagó y tiene acceso; no es un plan sin pagar.
 */
export function paymentStatusLabel(status: PaymentStatus, renewal: boolean): string {
  if (renewal && status === "pending") return "Renovación por pagar";
  if (renewal && status === "expired") return "Renovación vencida";
  return PAYMENT_STATUS_LABEL[status];
}

export const PAYMENT_STATUS_TONE: Record<
  PaymentStatus,
  "neutral" | "success" | "warning" | "danger"
> = {
  pending: "warning",
  approved: "success",
  declined: "danger",
  expired: "neutral",
  voided: "neutral",
  refunded: "neutral",
};

/**
 * Estado del acceso (politicas.md `PER-3`): pagado y esperando a que Sam lo autorice, activo o
 * vencido; `null` mientras no se pague.
 */
export type AccessStatus = "awaiting_authorization" | "active" | "expired";

export const ACCESS_STATUS_LABEL: Record<AccessStatus, string> = {
  awaiting_authorization: "Por autorizar",
  active: "Acceso activo",
  expired: "Acceso vencido",
};

export const ACCESS_STATUS_TONE: Record<AccessStatus, "neutral" | "success" | "warning"> = {
  awaiting_authorization: "warning",
  active: "success",
  expired: "neutral",
};

const ACCESS_STATUSES: readonly string[] = ["awaiting_authorization", "active", "expired"];

export const isAccessStatus = (value: string): value is AccessStatus =>
  ACCESS_STATUSES.includes(value);

/** A los 5 días esperando se les recuerda a los administradores (politicas.md `PER-8`). */
export const LONG_WAIT_DAYS = 5;

const DAY_MS = 24 * 60 * 60 * 1000;
/** Colombia está en UTC−5 todo el año (sin horario de verano). */
const BOGOTA_OFFSET_MS = -5 * 60 * 60 * 1000;
const bogotaDay = (ms: number) => Math.floor((ms + BOGOTA_OFFSET_MS) / DAY_MS);

/**
 * Días de calendario en Colombia desde que pagó (0 el mismo día): quien pagó anoche ya espera
 * «hace 1 día» esta mañana, aunque no hayan pasado 24 horas.
 */
export function daysWaiting(awaitingSince: string, now: number): number {
  const since = Date.parse(awaitingSince);
  return Number.isFinite(since) ? Math.max(0, bogotaDay(now) - bogotaDay(since)) : 0;
}

/** «Pagó hoy», «Espera hace 1 día», «Espera hace 6 días». */
export function waitingLabel(days: number): string {
  if (days === 0) return "Pagó hoy";
  return days === 1 ? "Espera hace 1 día" : `Espera hace ${days} días`;
}

/** Un alumno del buscador (`POST /admin/keys/search`). */
export type StudentOption = {
  keyId: string;
  publicId: string;
  name: string;
  email: string;
  /** Tiene algún acceso vigente (o en cola). */
  active: boolean;
};

/** Lo que trae el buscador: pocos resultados y cuántos coinciden en total. */
export type StudentMatches = { items: StudentOption[]; total: number };

export type CustomPlanStudent = Omit<StudentOption, "active">;

export type CustomPlan = {
  /** El id del plan: se arma en el editor (`/admin/planes/{id}`). */
  id: string;
  planSlug: string;
  name: string;
  published: boolean;
  accessDays: number;
  /** `null` si la llave ya no existe. */
  student: CustomPlanStudent | null;
  orderReference: string | null;
  /**
   * El de la orden que cuenta: la aprobada o, si no, la más reciente. Un link de renovación por
   * pagar va delante del pago anterior (politicas.md `PER-9`).
   */
  paymentStatus: PaymentStatus | null;
  priceCop: number;
  /** Descuento del acceso directo, ya restado. */
  creditCop: number;
  /** Lo que paga el alumno. */
  totalCop: number;
  /** Solo mientras el link se puede pagar; si no, `null`. */
  paymentLinkUrl: string | null;
  paymentLinkExpiresAt: string | null;
  createdAt: string | null;
  /** `null` mientras no se pague (o con un estado que el front no conoce). */
  accessStatus: AccessStatus | null;
  /** Desde cuándo espera a Sam, si está por autorizar. */
  awaitingSince: string | null;
  /** Hasta cuándo, si el acceso está activo (o cuándo venció). */
  accessExpiresAt: string | null;
  /** La orden que cuenta renueva el plan ya pagado (`PER-9`): sus días se suman al vencimiento. */
  renewal: boolean;
};

/** Lo que llena Sam: los 3 campos del formulario (spec `CustomPlanForm`). */
export type NewCustomPlan = { keyId: string; name: string; priceCop: number };

// Topes de la API (422 `INVALID_CUSTOM_PLAN`).
export const PLAN_NAME_MAX = 120;
export const PRICE_MIN_COP = 1_500;
export const PRICE_MAX_COP = 20_000_000;

/**
 * El precio escrito como lo escribe una persona en Colombia: «400.000», «$ 400.000» o «400000».
 * Solo pesos enteros: con decimales («400.000,50») o letras devuelve `null`.
 */
export function parsePriceCop(raw: string): number | null {
  const compact = raw.replace(/[\s$]/g, "");
  if (!/^\d{1,3}(\.\d{3})*$|^\d+$/.test(compact)) return null;
  const value = Number(compact.replaceAll(".", ""));
  return Number.isSafeInteger(value) ? value : null;
}

/** Qué falla en el precio, o `undefined` si sirve. */
export function priceIssue(raw: string): string | undefined {
  if (raw.trim() === "") return "Escribe el precio del plan.";
  const price = parsePriceCop(raw);
  if (price === null) return "Escribe el precio en pesos, sin centavos (por ejemplo 400.000).";
  if (price < PRICE_MIN_COP || price > PRICE_MAX_COP) {
    return "El precio debe estar entre $ 1.500 y $ 20.000.000.";
  }
  return undefined;
}

export type CustomPlanField = keyof NewCustomPlan;

const API_FIELDS: Record<string, CustomPlanField> = {
  key_id: "keyId",
  name: "name",
  price_cop: "priceCop",
};

/** El campo que rechazó la API (422 `INVALID_CUSTOM_PLAN` con `details.field`), o `null`. */
export function rejectedField(error: unknown): CustomPlanField | null {
  if (!(error instanceof AppError) || error.code !== "INVALID_CUSTOM_PLAN") return null;
  const { details } = error;
  const field =
    details !== null && typeof details === "object" && "field" in details ? details.field : null;
  return typeof field === "string" ? (API_FIELDS[field] ?? null) : null;
}

/**
 * «Generar nuevo link» se ofrece si no hay un link que se pueda pagar y el plan no está pagado: lo
 * normal es un link vencido (endpoints §10.2). Si la API no lo permite, responde 409
 * `PAYMENT_LINK_NOT_RENEWABLE` con el motivo, que se le muestra a Sam.
 */
export const canRenewLink = (plan: Pick<CustomPlan, "paymentStatus" | "paymentLinkUrl">) =>
  plan.paymentLinkUrl === null && plan.paymentStatus !== "approved";

/**
 * «Renovar el plan» (politicas.md `PER-9`): pagado, sin un link de renovación por pagar y con el
 * acceso ya autorizado (activo o vencido). Al pagarse, los días se suman al vencimiento sin volver
 * a autorizar.
 */
export const canRenewPlan = (
  plan: Pick<CustomPlan, "paymentStatus" | "paymentLinkUrl" | "accessStatus">,
) =>
  plan.paymentLinkUrl === null &&
  plan.paymentStatus === "approved" &&
  (plan.accessStatus === "active" || plan.accessStatus === "expired");

export type RenewBlockReason = "active" | "recently_expired" | "awaiting_authorization" | "review";

/** Por qué la API no generó otro link (409 `PAYMENT_LINK_NOT_RENEWABLE`). */
export type RenewBlock = { reason: RenewBlockReason; renewableAt: string | null };

const RENEW_REASONS: readonly string[] = [
  "active",
  "recently_expired",
  "awaiting_authorization",
  "review",
];

export function renewBlock(error: unknown): RenewBlock | null {
  if (!(error instanceof AppError) || error.code !== "PAYMENT_LINK_NOT_RENEWABLE") return null;
  const details = (error.details ?? {}) as { reason?: unknown; renewable_at?: unknown };
  const reason =
    typeof details.reason === "string" && RENEW_REASONS.includes(details.reason)
      ? (details.reason as RenewBlockReason)
      : null;
  if (!reason) return null;
  const renewableAt = typeof details.renewable_at === "string" ? details.renewable_at : null;
  return { reason, renewableAt };
}

/** Qué decirle a Sam, con la hora ya formateada si la API la manda. */
export function renewBlockMessage(block: RenewBlock, renewableAtText: string | null): string {
  switch (block.reason) {
    case "active":
      return "El link actual todavía se puede pagar: cópialo y envíalo.";
    case "recently_expired":
      return renewableAtText
        ? `El link acaba de vencer: podrás generar otro desde el ${renewableAtText}`
        : "El link acaba de vencer. Podrás generar otro en menos de una hora.";
    case "awaiting_authorization":
      return "Este plan está pagado y espera tu autorización: autorízalo antes de renovarlo.";
    case "review":
      return "El pago llegó con otro monto y lo está revisando soporte.";
  }
}

/** Ruta del editor de rutinas del plan (el mismo de los planes estándar). */
export const editorPath = (planId: string) => `/admin/planes/${encodeURIComponent(planId)}`;
