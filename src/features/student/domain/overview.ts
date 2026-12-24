// Lo que pinta /mis-planes (`GET /me/overview`, endpoints §7). Vencimientos, días restantes,
// progreso y precios los calcula la API: el front solo los muestra (guía front §7).

import { checkoutHref } from "@/shared/domain/durations";
import { purchaseLevelLabel, type PurchaseLevel } from "@/shared/domain/purchase-levels";

/** Avance de un plan comprado: días marcados como completados sobre los de todos sus niveles. */
export type PlanProgress = { completedDays: number; totalDays: number };

/** Producto con el que se compra un plan que el alumno no tiene. */
export type PlanUnlock = { productSlug: string; priceCop: number };

/**
 * «Sube a Intermedio» (politicas.md `NIV-4`): en el Básico comprado, si no tiene el Intermedio. Se
 * compra en el checkout del producto con `?nivel=intermedio` y `discountPct` % menos.
 */
export type LevelUpOffer = { productSlug: string; discountPct: number };

/**
 * Plan estándar comprado y vigente, en un nivel (politicas.md `NIV-1`): la API manda una entrada
 * por cada nivel que tiene, con su vencimiento, su renovación y su progreso.
 */
export type OwnedPlan = {
  slug: string;
  name: string;
  /**
   * El nivel comprado, o `null` en lo comprado antes de los niveles, que da los dos hasta que
   * vence (`NIV-6`).
   */
  level: PurchaseLevel | null;
  /** Fin del acceso (ISO, UTC). */
  expiresAt: string;
  /**
   * Producto para renovarlo: la API lo manda desde 7 días antes de vencer (HUB-20); si no, `null`.
   * Comprarlo extiende desde el vencimiento actual: no se pierden días.
   */
  renewal: {
    productSlug: string;
    /**
     * La duración del acceso que vence, si se sigue vendiendo (politicas.md `ACC-4`); `null`:
     * el checkout usa la de por defecto.
     */
    months: number | null;
    /** El mismo nivel (`NIV-3`); `null` en lo de antes de los niveles: se elige al renovar. */
    level: PurchaseLevel | null;
  } | null;
  /** Avance en este nivel (en lo de antes de los niveles, el de todo el plan). */
  progress: PlanProgress;
  levelUp: LevelUpOffer | null;
};

/** Plan estándar que el alumno no tiene (o que venció): se muestra en gris para venderlo. */
export type LockedPlan = {
  slug: string;
  name: string;
  /** `null` si el plan no se vende suelto (sin producto activo): no hay «Desbloquear». */
  unlock: PlanUnlock | null;
};

/**
 * Plan personalizado: va arriba de todo («Tu plan personalizado»). Pagado y sin autorizar
 * (politicas.md `PER-3`, `PER-5`), Sam lo está armando: sin contenido ni vencimiento, solo el
 * estado y WhatsApp. `whatsappUrl` es el botón para escribirle a Sam (`PER-7`), pendiente o
 * vigente; `null` si la API no lo manda.
 */
export type CustomPlan = { slug: string; name: string; whatsappUrl: string | null } & (
  { status: "active"; expiresAt: string } | { status: "awaiting"; awaitingSince: string | null }
);

/** Acceso directo con Sam. El número de WhatsApp no viene aquí (`GET /me/direct-access`). */
export type DirectAccessStatus = {
  active: boolean;
  /** Redondeado hacia arriba por la API: el último día cuenta como 1. 0 si venció. */
  daysLeft: number;
  questionnaireCompleted: boolean;
};

/**
 * Detalle del acceso directo (`GET /me/direct-access`). `whatsappUrl` es el enlace a Sam con el
 * mensaje prellenado: la API lo manda solo con acceso vigente **y** el cuestionario enviado (y si
 * tiene configurado el número). El front nunca lo arma: si es `null`, no hay botón.
 */
export type DirectAccessDetail = DirectAccessStatus & {
  /** Fin del acceso (ISO, UTC), o `null` si no está vigente. */
  expiresAt: string | null;
  whatsappUrl: string | null;
};

/**
 * «Completa el pack» (politicas.md `PAK-1` a `PAK-3`): `totalCop` es lo que cobra el checkout en
 * la duración `months` (la de por defecto) y en `level`, el nivel del pack que más le descuenta
 * (`NIV-5`); allí puede elegir otra duración u otro nivel.
 */
export type PackUpgrade = {
  productSlug: string;
  totalCop: number;
  months: number | null;
  level: PurchaseLevel | null;
};

export type Overview = {
  student: { name: string; publicId: string };
  customPlans: CustomPlan[];
  /** En el orden de la API (por nombre). */
  ownedPlans: OwnedPlan[];
  lockedPlans: LockedPlan[];
  /** `null` si ya tiene todos los planes del pack o no hay pack. */
  packUpgrade: PackUpgrade | null;
  /** `null` si nunca compró el acceso directo. */
  directAccess: DirectAccessStatus | null;
};

/**
 * El primer nombre para el saludo («Hola, Laura»). Desde #187 del back, `name` es el nombre
 * completo que se escribió en el checkout; las llaves viejas traen uno derivado del correo.
 */
export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? "";
}

/** Porcentaje entero (0–100) para la barra de progreso. Un plan sin días cargados va en 0. */
export function progressPercent({ completedDays, totalDays }: PlanProgress): number {
  if (totalDays <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((completedDays / totalDays) * 100)));
}

/** «5 de 24 días» (spec `PlanCard`). */
export function progressLabel({ completedDays, totalDays }: PlanProgress): string {
  return `${completedDays} de ${totalDays} ${totalDays === 1 ? "día" : "días"}`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Fechas de calendario en la hora de Colombia, como las muestra `formatDate`.
const BOGOTA_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Bogota",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const calendarDay = (ms: number) => Date.parse(`${BOGOTA_DAY.format(ms)}T00:00:00Z`);

/**
 * Días de calendario (hora de Colombia) hasta el último día en que sirve: 0 si es hoy, 1 si es
 * mañana. `expiresAt` es exclusivo (como en `lastMoment` de `@/shared/lib/access-end`): se cuenta
 * hasta 1 ms antes, para que la insignia coincida con «Vence el …» de la tarjeta. El overview no
 * trae los días de cada plan.
 */
export function daysUntil(expiresAt: string, now: number): number {
  const end = Date.parse(expiresAt) - 1;
  if (!Number.isFinite(end)) return 0;
  return Math.max(0, Math.round((calendarDay(end) - calendarDay(now)) / DAY_MS));
}

/** Insignia de un plan por renovar (spec `PlanCard`): «Vence en 5 días», «Vence mañana», «Vence hoy». */
export function renewalBadge(days: number): string {
  if (days <= 0) return "Vence hoy";
  return days === 1 ? "Vence mañana" : `Vence en ${days} días`;
}

/**
 * Ruta del checkout de un producto (renovar, desbloquear, subir de nivel o completar el pack), con
 * la duración (`?meses=N`) y el nivel (`?nivel=`) preseleccionados si se saben.
 */
export const checkoutPath = (
  productSlug: string,
  months?: number | null,
  level?: PurchaseLevel | null,
) => checkoutHref(productSlug, months, level);

/**
 * La insignia del nivel de una tarjeta: «Básico», «Intermedio» o, en lo comprado antes de los
 * niveles (`NIV-6`), «Básico e Intermedio».
 */
export function ownedLevelLabel(level: PurchaseLevel | null): string {
  return level ? purchaseLevelLabel(level) : "Básico e Intermedio";
}

/**
 * El producto con que se compra un plan, si el overview lo dice: el de «Sube a Intermedio», el de
 * la renovación o el de «Desbloquear». `null` si no lo trae (no se adivina el slug).
 */
export function planProductSlug(overview: Overview, slug: string): string | null {
  for (const plan of overview.ownedPlans) {
    if (plan.slug !== slug) continue;
    const product = plan.levelUp?.productSlug ?? plan.renewal?.productSlug;
    if (product) return product;
  }
  return overview.lockedPlans.find((plan) => plan.slug === slug)?.unlock?.productSlug ?? null;
}

/** Clave estable de una tarjeta de plan: el mismo plan sale una vez por nivel. */
export function ownedPlanKey(plan: Pick<OwnedPlan, "slug" | "level">): string {
  return `${plan.slug}:${plan.level ?? "todos"}`;
}

/** Vencido: inactivo o sin días (una sola regla para la insignia, el texto y el botón). */
export function isExpired({ active, daysLeft }: DirectAccessStatus): boolean {
  return !active || daysLeft <= 0;
}

/** «Quedan 21 días» / «Queda 1 día»; «Venció» si ya no está vigente. */
export function daysLeftLabel(status: DirectAccessStatus): string {
  if (isExpired(status)) return "Venció";
  return status.daysLeft === 1 ? "Queda 1 día" : `Quedan ${status.daysLeft} días`;
}

/** Con 3 días o menos, la tarjeta del acceso directo avisa en `warning` (spec `DirectAccessCard`). */
export const DIRECT_ACCESS_WARNING_DAYS = 3;

export function isRunningOut(status: DirectAccessStatus): boolean {
  return !isExpired(status) && status.daysLeft <= DIRECT_ACCESS_WARNING_DAYS;
}

/**
 * Sin planes propios (ni estándar ni personalizados): la sección de planes muestra el estado vacío.
 * El resto de la pantalla sigue (tarjeta del acceso directo y planes por desbloquear): un alumno
 * que solo compró el acceso directo también entra aquí.
 */
export function hasNoPlans(overview: Overview): boolean {
  return overview.ownedPlans.length === 0 && overview.customPlans.length === 0;
}
