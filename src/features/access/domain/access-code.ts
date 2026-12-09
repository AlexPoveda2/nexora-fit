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
 * Lleva lo que escribió la persona a la forma canónica `NXF-7KQ4-P9DM`: minúsculas, espacios,
 * guiones y el prefijo `NXF` son opcionales. Falla con `InvalidAccessCodeFormatError` si no
 * quedan 8 caracteres del alfabeto del código.
 */
export function normalizeAccessCode(raw: string): string {
  const compact = raw.toUpperCase().replace(SEPARATORS, "");
  // Se decide por la longitud, como el back: un cuerpo que empiece por azar con "NXF" (letras
  // válidas del alfabeto) no debe perder esos 3 caracteres.
  const body =
    compact.length === PREFIX.length + 8 && compact.startsWith(PREFIX)
      ? compact.slice(PREFIX.length)
      : compact;
  if (!BODY.test(body)) throw new InvalidAccessCodeFormatError();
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
