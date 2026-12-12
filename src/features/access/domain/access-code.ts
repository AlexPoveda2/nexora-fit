// Código de acceso NXF-XXXX-XXXX (planeación §5.4): 8 caracteres del alfabeto del back, Base32 de
// Crockford sin 0/O, 1/I/L ni U (`_CODE_ALPHABET` en app/domain/access.py). No distingue
// mayúsculas y se ignoran espacios y guiones, como en el back.

import { AppError } from "@/shared/domain/errors";

const BODY = /^[2-9A-HJKMNP-TV-Z]{8}$/;
// Separadores que se ignoran: espacios (también el de no separación), el guion y los guiones y
// rayas tipográficos que meten los teclados y los chats al pegar (U+2010–U+2015), y los
// caracteres invisibles de ancho cero (U+200B–U+200D, U+2060, U+FEFF).
const SEPARATORS = /[\s\-\u2010-\u2015\u200B-\u200D\u2060\uFEFF]/g;
const PREFIX = "NXF";
// Referencia de una orden `NXF-8F3K2M` (planeación §8.3, `_REFERENCE_ALPHABET` en
// app/domain/orders.py): mismo prefijo y mismo alfabeto que el código, pero 6 caracteres. Sale en
// el resultado del pago y en el comprobante de Wompi, así que se confunde con el código. Los 6
// caracteres van en un solo grupo: «NXF-7KQ4-P9» es un código al que le faltan 2, no una referencia.
const SEP = `${SEPARATORS.source}*`;
const ORDER_REFERENCE = new RegExp(`^${SEP}${PREFIX}${SEP}[2-9A-HJKMNP-TV-Z]{6}${SEP}$`);

/**
 * El texto escrito no puede ser un código. Se detecta antes de llamar a la API para no gastar uno
 * de los intentos que cuenta el back (5 fallos en 15 min piden captcha, planeación §5.6).
 */
export class InvalidAccessCodeFormatError extends AppError {
  constructor() {
    // Sin texto para la persona: la UI lo traduce con errorMessage() (error-messages.ts).
    super("INVALID_CODE_FORMAT", 422);
    this.name = "InvalidAccessCodeFormatError";
  }
}

/**
 * Lo escrito es la referencia de una orden (`NXF-8F3K2M`), no el código de acceso. Como el error de
 * formato, se detecta sin llamar a la API; tiene su propio código para decirle a la persona dónde
 * está el código de verdad (issue #184).
 */
export class OrderReferenceNotCodeError extends AppError {
  constructor() {
    super("ORDER_REFERENCE_NOT_CODE", 422);
    this.name = "OrderReferenceNotCodeError";
  }
}

/**
 * Lleva lo que escribió la persona a la forma canónica `NXF-7KQ4-P9DM`: minúsculas, espacios,
 * guiones y el prefijo `NXF` son opcionales. Falla con `OrderReferenceNotCodeError` si es la
 * referencia de una orden, y con `InvalidAccessCodeFormatError` si no quedan 8 caracteres del
 * alfabeto del código.
 */
export function normalizeAccessCode(raw: string): string {
  const compact = raw.toUpperCase().replace(SEPARATORS, "");
  // Se decide por la longitud, como el back: un cuerpo que empiece por azar con "NXF" (letras
  // válidas del alfabeto) no debe perder esos 3 caracteres.
  const body =
    compact.length === PREFIX.length + 8 && compact.startsWith(PREFIX)
      ? compact.slice(PREFIX.length)
      : compact;
  if (!BODY.test(body)) {
    // Solo con el prefijo: 6 caracteres sueltos también pueden ser un código a medias.
    if (ORDER_REFERENCE.test(raw.toUpperCase())) {
      throw new OrderReferenceNotCodeError();
    }
    throw new InvalidAccessCodeFormatError();
  }
  return `${PREFIX}-${body.slice(0, 4)}-${body.slice(4)}`;
}

// Sin la bandera `g`: `test` con `g` guarda `lastIndex` entre llamadas.
const HAS_SEPARATOR = new RegExp(SEPARATORS.source);

/** Una pieza de texto es un código escrito como se entrega: con `NXF`, con separador o con dígitos. */
function isTypedCode(text: string): boolean {
  const trimmed = text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
  try {
    normalizeAccessCode(trimmed);
  } catch {
    return false;
  }
  return /^nxf/i.test(trimmed) || HAS_SEPARATOR.test(trimmed) || /\d/.test(trimmed);
}

/**
 * Parece un código de acceso escrito en un buscador del panel, para que no termine en una URL, el
 * historial ni los logs (contrato §10.7). Lo encuentra también entre otras palabras o con
 * puntuación alrededor («NXF-7KQ4-P9DM.»). Para no bloquear nombres de 8 letras como «Fernanda»
 * (todas del alfabeto del código), uno sin `NXF`, sin guion o espacio y sin dígitos no cuenta:
 * los códigos se entregan como `NXF-XXXX-XXXX`.
 */
export function looksLikeAccessCode(raw: string): boolean {
  if (isTypedCode(raw)) return true;
  return raw.split(/\s+/).some((word) => word !== "" && isTypedCode(word));
}

/**
 * Puede ser un código de acceso, completo o a medias: lo que se va escribiendo o pegando por
 * partes en un buscador (`NXF-7K`, `nxf 7kq4 p9`, `PDMK-`). Más amplio que `looksLikeAccessCode`,
 * para decidir qué no se escribe en la URL: ni un pedazo del código va a la URL ni al historial
 * (contrato §10.7). Cuenta:
 * - `NXF` seguido de caracteres del alfabeto, también con texto pegado antes o después
 *   («Código:NXF-7KQ4-P9DM2»). Incluye las referencias de las órdenes (`NXF-8F3K2M`), que
 *   comparten prefijo y alfabeto;
 * - sin prefijo, la forma `XXXX-XXXX` a medias: un grupo de 4 (`PDMK`, `7KQ4-`), solo o seguido
 *   de otro de hasta 4, o un solo grupo de hasta 8 con algún dígito.
 * Así también cuentan las palabras de 4 letras del alfabeto («Sara»): no van a la URL, aunque sí se
 * buscan. No cuentan los demás nombres de una palabra sin dígitos («Ana», «Fernanda»), los de dos
 * palabras sin la forma 4 + 4 («Ana Paz») ni los correos. Por eso un código sin prefijo ni guion
 * cuyas primeras 5 o más letras no traen dígitos (`PDMKH`) no se distingue de un nombre.
 */
export function mightBeAccessCode(raw: string): boolean {
  if (looksLikeAccessCode(raw)) return true;
  return [raw, ...raw.split(/\s+/)].some(isCodeStart);
}

const CODE_CHARS = /^[2-9A-HJKMNP-TV-Z]*$/;
const GROUP = 4;

function isCodeStart(text: string): boolean {
  const trimmed = text.toUpperCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
  const compact = trimmed.replace(SEPARATORS, "");
  const prefixAt = compact.indexOf(PREFIX);
  if (prefixAt >= 0) {
    // Lo que sigue a `NXF`, hasta el largo del cuerpo: después puede venir cualquier cosa.
    const start = prefixAt + PREFIX.length;
    return CODE_CHARS.test(compact.slice(start, start + 8));
  }
  if (compact === "" || compact.length > 8 || !CODE_CHARS.test(compact)) return false;
  const [first = "", second, ...more] = trimmed.split(SEPARATORS).filter((group) => group !== "");
  if (more.length > 0) return false;
  if (second !== undefined) return first.length === GROUP && second.length <= GROUP;
  // Un grupo de 4 solo es el primer grupo de un código (`PDMK`, `7KQ4-`).
  return /\d/.test(first) || first.length === GROUP;
}
