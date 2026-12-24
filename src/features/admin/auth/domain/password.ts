// Contraseña del panel (politicas.md `ADM-3`, endpoints §10.1 del back): de 12 a 128 caracteres.
// Se guarda tal cual la escribió la persona: no se le quitan espacios.

import { AppError } from "@/shared/domain/errors";

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

/**
 * La contraseña nueva no cumple la regla. Mismo código que el 422 de la API (`INVALID_PASSWORD`),
 * así la UI usa un solo texto venga de aquí o de la API.
 */
export class InvalidPasswordError extends AppError {
  constructor() {
    // Sin texto para la persona: la UI lo traduce con errorMessage() (error-messages.ts).
    super("INVALID_PASSWORD", 422);
    this.name = "InvalidPasswordError";
  }
}

/**
 * Cuenta caracteres como la API (puntos de código: una eñe o un emoji cuentan uno), no unidades
 * UTF-16 de `length`.
 */
export function passwordLength(password: string): number {
  return [...password].length;
}

export function isValidPassword(password: string): boolean {
  const length = passwordLength(password);
  return length >= PASSWORD_MIN_LENGTH && length <= PASSWORD_MAX_LENGTH;
}

/** Falla con `InvalidPasswordError` si no tiene de 12 a 128 caracteres. */
export function assertValidPassword(password: string): void {
  if (!isValidPassword(password)) throw new InvalidPasswordError();
}
