// Reglas puras del formulario de checkout (planeación §5.3). La validación de los campos la hace
// el esquema de Zod en ui/; aquí solo lo que también usa el caso de uso.

/**
 * Versión de los términos, el aviso de salud y el tratamiento de datos que acepta la persona
 * (Ley 1581, planeación §13). La API la guarda con la orden; se sube cuando cambie el texto legal.
 */
export const TERMS_VERSION = "2026-10";

/** Adonde se va después de pagar: la página que consulta el resultado (planeación §5.3, paso 6). */
export const PAYMENT_RESULT_PATH = "/pago/resultado";

const COLOMBIA_PREFIX = "+57";

/**
 * WhatsApp en formato internacional (`+573001234567`), o `null` si se dejó vacío. Se aceptan
 * espacios, guiones y paréntesis; un celular colombiano de 10 dígitos (3xx) recibe el +57, que es
 * el prefijo con el que la API arma los datos del Widget.
 */
export function normalizeWhatsapp(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const digits = trimmed.replace(/\D/g, "");
  if (!trimmed.startsWith("+") && digits.length === 10 && digits.startsWith("3")) {
    return `${COLOMBIA_PREFIX}${digits}`;
  }
  return `+${digits}`;
}

/** `true` si está vacío o parece un número: solo dígitos y separadores, 8 a 15 dígitos (E.164). */
export function isValidWhatsapp(raw: string): boolean {
  const normalized = normalizeWhatsapp(raw);
  if (normalized === null) return true;
  if (/[^\d\s()+-]/.test(raw.trim())) return false;
  return /^\+\d{8,15}$/.test(normalized);
}

/** Duración del acceso para el resumen: "1 año", "2 años" o "30 días". */
export function formatAccessDuration(days: number): string {
  if (days > 0 && days % 365 === 0) {
    const years = days / 365;
    return years === 1 ? "1 año" : `${years} años`;
  }
  return days === 1 ? "1 día" : `${days} días`;
}
