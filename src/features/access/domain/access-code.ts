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
