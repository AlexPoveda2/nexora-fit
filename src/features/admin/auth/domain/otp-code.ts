// Código de 6 dígitos del mes del login del panel (endpoints §10.1, `ADM-3`). Llega al correo; al
// copiarlo pueden venir espacios o guiones («123 456»), que se ignoran.

import { AppError } from "@/shared/domain/errors";

export const OTP_LENGTH = 6;

const SEPARATORS = /[\s\-‐-―​-‍⁠﻿]/g;
const DIGITS = new RegExp(`^\\d{${OTP_LENGTH}}$`);

/**
 * Lo escrito no puede ser un código. Se detecta antes de llamar a la API: cada intento cuenta y el
 * desafío solo admite 5.
 */
export class InvalidOtpFormatError extends AppError {
  constructor() {
    // Sin texto para la persona: la UI lo traduce con errorMessage() (error-messages.ts).
    super("INVALID_OTP_FORMAT", 422);
    this.name = "InvalidOtpFormatError";
  }
}

/** `"123 456"` → `"123456"`. Falla con `InvalidOtpFormatError` si no quedan 6 dígitos. */
export function normalizeOtpCode(raw: string): string {
  const code = raw.replace(SEPARATORS, "");
  if (!DIGITS.test(code)) throw new InvalidOtpFormatError();
  return code;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * El id del desafío que devuelve el login cuando falta el código del mes (un UUID). Va en la URL
 * del paso del código (`/admin/login?desafio=…`) para que recargar la página no pierda el login;
 * solo no sirve para entrar: hace falta el código del correo.
 */
export function isChallengeId(value: string): boolean {
  return UUID.test(value);
}
