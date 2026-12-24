// Lista de acceso directo del panel (planeación §10, endpoints §10.2): quién pagó para escribirle a
// Sam y su cuestionario, para que Sam llegue a la conversación sabiendo qué necesita. El
// cuestionario son datos de salud (lesiones, edad): no van a analítica ni a logs (guía front §9.1).

export type FitnessLevel = "basic" | "intermediate" | "advanced";

export const FITNESS_LEVEL_LABEL: Record<FitnessLevel, string> = {
  basic: "Básico",
  intermediate: "Intermedio",
  advanced: "Avanzado",
};

const SPORT_LABEL: Record<string, string> = {
  BOX: "Boxeo",
  CAL: "Calistenia",
  RUN: "Running",
  GYM: "Gimnasio",
};

/** Nombre del deporte; un código que el front no conoce se muestra tal cual. */
export const sportLabel = (code: string) => SPORT_LABEL[code] ?? code;

/** El cuestionario guardado (mismo formato que `GET /me/questionnaire`). */
export type BuyerQuestionnaire = {
  goal: string;
  sports: string[];
  level: FitnessLevel;
  daysAvailable: number;
  injuries: string | null;
  equipment: string[];
  age: number;
  submittedAt: string;
  updatedAt: string;
};

export type DirectAccessBuyer = {
  keyId: string;
  /** El ID que el alumno manda en el primer mensaje de WhatsApp. */
  publicId: string;
  name: string;
  email: string;
  whatsapp: string | null;
  active: boolean;
  /** Fin del acceso vigente, o cuándo venció. */
  expiresAt: string;
  daysLeft: number;
  /** `null` si todavía no lo envía. */
  questionnaire: BuyerQuestionnaire | null;
};

export type DirectAccessPage = {
  items: DirectAccessBuyer[];
  total: number;
  page: number;
  pageSize: number;
};

export type ActiveFilter = "all" | "active" | "expired";

export type DirectAccessQuery = {
  /** Busca en `public_id`, nombre o correo (contiene, sin mayúsculas). */
  q: string;
  active: ActiveFilter;
  page: number;
};

/** Una página más cada vez que se llega al final de la lista (la API permite hasta 100). */
export const DIRECT_ACCESS_PAGE_SIZE = 50;

/**
 * «Quedan 12 días», «Queda 1 día» o «Venció el …» (la fecha la da quien llama). La API redondea
 * hacia arriba: un acceso vigente siempre tiene al menos 1 día.
 */
export function accessText(buyer: DirectAccessBuyer, expiresAtText: string): string {
  if (!buyer.active) return `Venció el ${expiresAtText}`;
  const days = Math.max(1, buyer.daysLeft);
  return days === 1 ? "Queda 1 día" : `Quedan ${days} días`;
}
