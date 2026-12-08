// Código de acceso NXF-XXXX-XXXX (planeación §5.4): 8 caracteres del alfabeto del back, Base32 de
// Crockford sin 0/O, 1/I/L ni U (`_CODE_ALPHABET` en app/domain/access.py). No distingue
// mayúsculas y se ignoran espacios y guiones, como en el back.

import { AppError } from "@/shared/domain/errors";

const BODY = /^[2-9A-HJKMNP-TV-Z]{8}$/;
const PREFIX = "NXF";

/**
 * El texto escrito no puede ser un código. Se detecta antes de llamar a la API para no gastar uno
 * de los intentos que cuenta el back (5 fallos en 15 min piden captcha, planeación §5.6).
 */
export class InvalidAccessCodeFormatError extends AppError {
  constructor() {
    super("INVALID_CODE_FORMAT", 422, "El código tiene el formato NXF-XXXX-XXXX.");
    this.name = "InvalidAccessCodeFormatError";
  }
}

/**
 * Lleva lo que escribió la persona a la forma canónica `NXF-7KQ4-P9DM`: minúsculas, espacios,
 * guiones y el prefijo `NXF` son opcionales. Falla con `InvalidAccessCodeFormatError` si no
 * quedan 8 caracteres del alfabeto del código.
 */
export function normalizeAccessCode(raw: string): string {
  const compact = raw.toUpperCase().replace(/[\s-]/g, "");
  // Se decide por la longitud, como el back: un cuerpo que empiece por azar con "NXF" (letras
  // válidas del alfabeto) no debe perder esos 3 caracteres.
  const body =
    compact.length === PREFIX.length + 8 && compact.startsWith(PREFIX)
      ? compact.slice(PREFIX.length)
      : compact;
  if (!BODY.test(body)) throw new InvalidAccessCodeFormatError();
  return `${PREFIX}-${body.slice(0, 4)}-${body.slice(4)}`;
}
