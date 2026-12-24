// Niveles de compra de un plan por deporte y del pack (politicas.md `NIV-1`, `NIV-2`): se compra
// uno, Básico o Intermedio. El checkout, «Mis planes», la página del plan y el catálogo comparten
// el nombre que se muestra y el parámetro `?nivel=` del checkout, que va en español
// (`basico` / `intermedio`, como en los correos de renovación del back) y se traduce al valor
// de la API (`basic` / `intermediate`).

export const PURCHASE_LEVELS = ["basic", "intermediate"] as const;

export type PurchaseLevel = (typeof PURCHASE_LEVELS)[number];

export function isPurchaseLevel(value: unknown): value is PurchaseLevel {
  return typeof value === "string" && (PURCHASE_LEVELS as readonly string[]).includes(value);
}

// Nombres fijos de los niveles («Voz y textos» de UX.md): la UI nunca muestra el valor crudo.
const LABELS: Record<PurchaseLevel, string> = { basic: "Básico", intermediate: "Intermedio" };

/** «Básico» o «Intermedio». */
export function purchaseLevelLabel(level: PurchaseLevel): string {
  return LABELS[level];
}

const PARAMS: Record<PurchaseLevel, string> = { basic: "basico", intermediate: "intermedio" };

/** El valor de `?nivel=` para un nivel: `basico` o `intermedio`. */
export function levelParam(level: PurchaseLevel): string {
  return PARAMS[level];
}

/**
 * El nivel de `?nivel=`, o `null` si no viene o no es uno de los dos: entonces el checkout cotiza
 * el de por defecto (Básico). Acepta la tilde y mayúsculas («Básico»), por si alguien lo escribe
 * a mano.
 */
export function parseLevelParam(raw: string | string[] | undefined | null): PurchaseLevel | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return null;
  const normalized = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
  return PURCHASE_LEVELS.find((level) => PARAMS[level] === normalized) ?? null;
}
