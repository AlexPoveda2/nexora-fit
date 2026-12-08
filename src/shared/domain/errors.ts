// Error de aplicación: toda falla que cruza una frontera (HTTP, validación, etc.) se normaliza
// a este tipo antes de llegar a application/ui (guía front §3).
export class AppError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: string, status: number, message?: string, details?: unknown) {
    super(message ?? code);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

/**
 * IDs de video que la API no encontró (`UNKNOWN_VIDEO_IDS`, contrato §10.3): vienen en
 * `error.details.video_ids`. También acepta `details` como arreglo, la forma que se usaba antes.
 * Sin vacíos ni repetidos. Devuelve `[]` para cualquier otro error. El editor de planes los usa
 * para marcar los ejercicios que los referencian.
 */
export function unknownVideoIds(error: unknown): string[] {
  if (!(error instanceof AppError) || error.code !== "UNKNOWN_VIDEO_IDS") return [];
  const { details } = error;
  const ids =
    details !== null && typeof details === "object" && "video_ids" in details
      ? details.video_ids
      : details;
  if (!Array.isArray(ids)) return [];
  const clean = ids.filter((id): id is string => typeof id === "string").map((id) => id.trim());
  return [...new Set(clean.filter((id) => id !== ""))];
}
