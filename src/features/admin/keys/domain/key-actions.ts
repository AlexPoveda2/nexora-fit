import { AppError } from "@/shared/domain/errors";
import type { PurchaseLevel } from "@/shared/domain/purchase-levels";

import type { KeySummary } from "./key";

// Acciones de soporte sobre un alumno (TF-58, contrato §10.7): editar su contacto, reenviar o
// regenerar el código, cerrar dispositivos, dar una cortesía y ajustar o revocar un acceso. El
// código de acceso nunca llega aquí: la API no lo devuelve.

/** Lo que cambió del contacto (`PATCH /admin/keys/{id}` recibe solo eso). */
export type ContactChanges = { name?: string; email?: string; whatsapp?: string | null };

export type ContactForm = { name: string; email: string; whatsapp: string };

export type ContactField = keyof ContactForm;

// Las reglas del back (app/domain/access.py): nombre de 1 a 160, correo con forma de correo y
// hasta 160, y celular de Colombia (10 dígitos que empiezan por 3, con o sin +57).
export const NAME_MAX = 160;
export const EMAIL_MAX = 160;
export const WHATSAPP_MAX = 20;

/** Un campo del contacto que no vale (vacío, muy largo o un correo sin forma de correo). */
export class InvalidContactError extends AppError {
  constructor(readonly field: ContactField) {
    super("INVALID_CUSTOMER_DATA", 422, undefined, { field });
    this.name = "InvalidContactError";
  }
}

const EMAIL = /^[^@\s]+@[^@\s.]+(\.[^@\s.]+)+$/;
const COLOMBIAN_MOBILE = /^(\+?57)?3\d{9}$/;
const PHONE_SEPARATORS = /[\s().-]/g;

/**
 * Lo que cambió respecto del alumno, ya limpio: sin espacios de más, el correo en minúsculas y un
 * WhatsApp vacío como `null` (lo borra; el back guarda el resto como `+573001234567`). Falla con
 * `InvalidContactError` si un campo no vale.
 */
export function contactChanges(
  current: Pick<KeySummary, "name" | "email" | "whatsapp">,
  form: ContactForm,
): ContactChanges {
  const name = form.name.trim().replace(/\s+/g, " ");
  const email = form.email.trim().toLowerCase();
  // Como el back: sin los separadores no queda nada → se borra.
  const whatsapp = form.whatsapp.replace(PHONE_SEPARATORS, "") === "" ? null : form.whatsapp.trim();
  if (name === "" || name.length > NAME_MAX) throw new InvalidContactError("name");
  if (!EMAIL.test(email) || email.length > EMAIL_MAX) throw new InvalidContactError("email");
  if (whatsapp !== null && !COLOMBIAN_MOBILE.test(whatsapp.replace(PHONE_SEPARATORS, ""))) {
    throw new InvalidContactError("whatsapp");
  }
  const changes: ContactChanges = {};
  if (name !== current.name) changes.name = name;
  if (email !== current.email.toLowerCase()) changes.email = email;
  if (whatsapp !== current.whatsapp) changes.whatsapp = whatsapp;
  return changes;
}

export const hasChanges = (changes: ContactChanges) => Object.keys(changes).length > 0;

/** Un plan para la cortesía (`GET /admin/plans`). */
export type PlanOption = {
  id: string;
  name: string;
  isCustom: boolean;
  /** El alumno del plan personalizado; `null` en los estándar. */
  keyId: string | null;
};

/** Los planes estándar y el personalizado de este alumno (la API no acepta otros). */
export const courtesyPlans = (plans: readonly PlanOption[], keyId: string) =>
  plans.filter((plan) => !plan.isCustom || plan.keyId === keyId);

export type CourtesyType = "plan" | "direct_access";

export type CourtesyInput = {
  type: CourtesyType;
  /** El plan elegido; `null` en el acceso directo. */
  plan: PlanOption | null;
  /** Obligatorio en un plan estándar (politicas.md `NIV-1`); `null` en lo demás. */
  level: PurchaseLevel | null;
  days: number;
};

/** Un plan estándar se da en un nivel; el personalizado y el acceso directo no tienen niveles. */
export const courtesyNeedsLevel = (type: CourtesyType, plan: PlanOption | null) =>
  type === "plan" && plan !== null && !plan.isCustom;

export const COURTESY_DAYS_MIN = 1;
export const COURTESY_DAYS_MAX = 730;

export type CourtesyField = "planId" | "level" | "days";

export class InvalidCourtesyError extends AppError {
  constructor(readonly field: CourtesyField) {
    super("INVALID_ENTITLEMENT", 422, undefined, { field });
    this.name = "InvalidCourtesyError";
  }
}

/**
 * Un plan si es de plan (no en el acceso directo), su nivel si es estándar y de 1 a 730 días
 * enteros. Lo que no aplica (el plan en el acceso directo, el nivel fuera de un plan estándar) se
 * quita: la API lo rechaza.
 */
export function validateCourtesy(input: CourtesyInput): CourtesyInput {
  if (input.type === "plan" && !input.plan) throw new InvalidCourtesyError("planId");
  const needsLevel = courtesyNeedsLevel(input.type, input.plan);
  if (needsLevel && !input.level) throw new InvalidCourtesyError("level");
  if (
    !Number.isInteger(input.days) ||
    input.days < COURTESY_DAYS_MIN ||
    input.days > COURTESY_DAYS_MAX
  ) {
    throw new InvalidCourtesyError("days");
  }
  return {
    ...input,
    plan: input.type === "plan" ? input.plan : null,
    level: needsLevel ? input.level : null,
  };
}

// Días de calendario en la hora de Colombia («2026-12-31»), como los pide la API en `until`.
const BOGOTA_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Bogota",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Hoy en Colombia (`now` lo pasa quien llama). */
export const bogotaToday = (now: Date) => BOGOTA_DAY.format(now);

/**
 * El último día (Colombia) en que sirve, en el formato de `until`; "" si no se puede leer.
 * `ends_at` es exclusivo, como en `lastMoment` (`@/shared/lib/access-end`).
 */
export function lastDay(endsAt: string): string {
  const ms = Date.parse(endsAt);
  return Number.isNaN(ms) ? "" : BOGOTA_DAY.format(ms - 1);
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Entre qué días se puede ajustar un acceso, como el back: el nuevo fin tiene que ser después de
 * hoy y del inicio, y no alargarlo más de 730 días desde su fin actual (o desde hoy, si ya venció).
 * El tope se toma un día antes para no chocar con la hora del fin.
 */
export function untilRange(
  entitlement: { startsAt: string; endsAt: string },
  now: Date,
): { min: string; max: string } {
  const today = bogotaToday(now);
  const start = Date.parse(entitlement.startsAt);
  const startDay = Number.isNaN(start) ? today : BOGOTA_DAY.format(start);
  const end = Date.parse(entitlement.endsAt);
  const base = Math.max(Number.isNaN(end) ? 0 : end, now.getTime());
  return {
    min: startDay > today ? startDay : today,
    max: BOGOTA_DAY.format(base + (COURTESY_DAYS_MAX - 1) * DAY_MS),
  };
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export class InvalidUntilError extends AppError {
  constructor() {
    super("INVALID_ENTITLEMENT", 422, undefined, { field: "until" });
    this.name = "InvalidUntilError";
  }
}

/** `until` es un día (`YYYY-MM-DD`) dentro de `untilRange`. */
export function validateUntil(until: string, range: { min: string; max: string }): string {
  if (!DAY.test(until) || until < range.min || until > range.max) throw new InvalidUntilError();
  return until;
}

const detailsOf = (error: unknown): Record<string, unknown> | null =>
  error instanceof AppError && error.details !== null && typeof error.details === "object"
    ? (error.details as Record<string, unknown>)
    : null;

const CONTACT_FIELDS: readonly string[] = ["name", "email", "whatsapp"];

/** El campo del contacto que rechazó la API (o la validación), para marcarlo. */
export function rejectedContactField(error: unknown): ContactField | null {
  if (!(error instanceof AppError) || error.code !== "INVALID_CUSTOMER_DATA") return null;
  const field = detailsOf(error)?.field;
  return typeof field === "string" && CONTACT_FIELDS.includes(field)
    ? (field as ContactField)
    : null;
}

/** 409 `EMAIL_TAKEN`: el id del alumno que ya tiene ese correo (o `null`). */
export function emailTakenBy(error: unknown): string | null {
  if (!(error instanceof AppError) || error.code !== "EMAIL_TAKEN") return null;
  const keyId = detailsOf(error)?.key_id;
  return typeof keyId === "string" ? keyId : null;
}

const COURTESY_FIELDS: Record<string, CourtesyField> = {
  plan_id: "planId",
  level: "level",
  days: "days",
};

/**
 * El campo de la cortesía que rechazó la API (`plan_id`, `level` o `days`) o la validación. Un plan
 * estándar sin nivel responde `LEVEL_UNAVAILABLE`: también es del nivel.
 */
export function rejectedCourtesyField(error: unknown): CourtesyField | null {
  if (error instanceof InvalidCourtesyError) return error.field;
  if (error instanceof AppError && error.code === "LEVEL_UNAVAILABLE") return "level";
  if (!(error instanceof AppError) || error.code !== "INVALID_ENTITLEMENT") return null;
  const field = detailsOf(error)?.field;
  return typeof field === "string" ? (COURTESY_FIELDS[field] ?? null) : null;
}

/** 422 con `reason: "superseded"`: ese acceso ya venció y otro lo reemplazó. */
export const isSuperseded = (error: unknown) =>
  error instanceof AppError &&
  error.code === "INVALID_ENTITLEMENT" &&
  detailsOf(error)?.reason === "superseded";

/** «1 dispositivo», «3 dispositivos». */
export const devicesText = (count: number) =>
  count === 1 ? "1 dispositivo" : `${count} dispositivos`;

export type RegenerateResult = { email: string; emailSent: boolean; revokedSessions: number };
