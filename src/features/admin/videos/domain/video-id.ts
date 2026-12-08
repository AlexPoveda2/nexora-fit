// ID de un video de la biblioteca: `<DEPORTE>-<CATEGORÍA>-<NÚMERO>` (planeación §7.2), por ejemplo
// `BOX-GOL-001`. Los planes lo referencian, así que no cambia nunca después de registrarlo.

import { AppError } from "@/shared/domain/errors";

const VIDEO_ID = /^([A-Z]{3})-([A-Z]{3})-(\d{3})$/;

export type VideoIdProblem = "format" | "prefix";

/** El ID no sirve: no tiene la forma `BOX-GOL-001` o no es del deporte y la categoría elegidos. */
export class InvalidVideoIdError extends AppError {
  constructor() {
    // Sin texto para la persona: la UI lo traduce con errorMessage() (error-messages.ts).
    super("INVALID_VIDEO_ID", 422);
    this.name = "InvalidVideoIdError";
  }
}

/** `" box-gol-001 "` → `"BOX-GOL-001"`, sin validar el formato (igual que la API). */
export function normalizeVideoId(raw: string): string {
  return raw.trim().toUpperCase();
}

/**
 * Qué le falta al ID para registrarse en ese deporte y esa categoría, o `null` si sirve. Las
 * mismas reglas de la API: tres letras, tres letras y un número de 001 a 999, con el prefijo del
 * deporte y la categoría del video (los deportes válidos los da `GET /admin/sports`).
 */
export function videoIdProblem(
  raw: string,
  sport: string,
  category: string,
): VideoIdProblem | null {
  const match = VIDEO_ID.exec(normalizeVideoId(raw));
  if (!match || match[3] === "000") return "format";
  if (match[1] !== sport || match[2] !== category) return "prefix";
  return null;
}

/** El ID normalizado. Falla con `InvalidVideoIdError` si no sirve para ese deporte y categoría. */
export function checkVideoId(raw: string, sport: string, category: string): string {
  if (videoIdProblem(raw, sport, category)) throw new InvalidVideoIdError();
  return normalizeVideoId(raw);
}
