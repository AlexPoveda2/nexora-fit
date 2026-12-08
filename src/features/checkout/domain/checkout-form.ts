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
// Celular colombiano: 10 dígitos que empiezan por 3, con o sin +57 / 57 adelante.
const COLOMBIAN_MOBILE = /^(?:\+?57)?(3\d{9})$/;

/**
 * WhatsApp como `+573001234567`, o `null` si se dejó vacío o no es un celular colombiano. Se
 * aceptan espacios, guiones y paréntesis. Solo Colombia: la API arma los datos del Widget
 * siempre con el prefijo +57 (`create_order.py`), así que un número de otro país llegaría a
 * Wompi con el indicativo equivocado.
 */
export function normalizeWhatsapp(raw: string): string | null {
  const compact = raw.trim().replace(/[\s().-]/g, "");
  const match = COLOMBIAN_MOBILE.exec(compact);
  return match ? `${COLOMBIA_PREFIX}${match[1]}` : null;
}

/** `true` si está vacío (es opcional) o es un celular colombiano. */
export function isValidWhatsapp(raw: string): boolean {
  return raw.trim() === "" || normalizeWhatsapp(raw) !== null;
}

/** Duración del acceso para el resumen: "1 año", "2 años" o "30 días". */
export function formatAccessDuration(days: number): string {
  if (days > 0 && days % 365 === 0) {
    const years = days / 365;
    return years === 1 ? "1 año" : `${years} años`;
  }
  return days === 1 ? "1 día" : `${days} días`;
}
