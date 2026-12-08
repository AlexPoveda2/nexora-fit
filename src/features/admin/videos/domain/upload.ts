// Subida del archivo de un video (endpoints §10.4): la API entrega las instrucciones firmadas y el
// navegador sube directo al proveedor (Bunny, por TUS), sin pasar por la API. Al terminar se avisa
// con `upload/complete` y el video queda procesándose hasta que Bunny lo deja listo.

import { AppError } from "@/shared/domain/errors";

/** Lo que responde `POST /admin/videos/{id}/upload`. La firma vence a las 4 h. */
export type UploadTicket = {
  uploadId: string;
  provider: string;
  method: string;
  endpoint: string;
  headers: Record<string, string>;
  metadata: Record<string, string>;
  expiresAt: Date;
};

export type UploadProgress = { bytesSent: number; bytesTotal: number };

/**
 * Margen antes de que venza la firma: una subida que reanuda con una firma a punto de vencer se
 * cortaría a mitad. Con menos de esto se pide una nueva (y la subida vuelve a empezar).
 */
const TICKET_MARGIN_MS = 10 * 60_000;

/** La firma sirve para empezar o reanudar ahora (`now` se recibe: el dominio no lee el reloj). */
export function isTicketUsable(ticket: UploadTicket, now: Date): boolean {
  return ticket.expiresAt.getTime() - now.getTime() > TICKET_MARGIN_MS;
}

/** El archivo elegido no es un video (o está vacío). */
export class InvalidVideoFileError extends AppError {
  constructor() {
    super("INVALID_VIDEO_FILE", 422);
    this.name = "InvalidVideoFileError";
  }
}

const VIDEO_EXTENSIONS = /\.(mp4|m4v|mov|webm|mkv|avi|mpe?g|3gp)$/i;

/**
 * Un video que se puede subir: no vacío y de tipo `video/*` o con extensión de video (algunos
 * celulares no dan el tipo, y algunos sistemas dicen `application/octet-stream` de un .mkv).
 */
export function checkVideoFile(file: { name: string; type: string; size: number }): void {
  const looksLikeVideo = file.type.startsWith("video/") || VIDEO_EXTENSIONS.test(file.name);
  if (file.size <= 0 || !looksLikeVideo) throw new InvalidVideoFileError();
}

/**
 * `0–99`, sin decimales. El 100 % lo pone quien sabe que el proveedor confirmó el último byte: el
 * progreso cuenta lo que el navegador envió, y una conexión puede cortarse después.
 */
export function progressPercent({ bytesSent, bytesTotal }: UploadProgress): number {
  if (bytesTotal <= 0) return 0;
  return Math.min(99, Math.floor((bytesSent / bytesTotal) * 100));
}

/** `157286400` → `"150 MB"`; menos de 10 MB, con un decimal (`"5,7 MB"`). */
export function formatMegabytes(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  const rounded = mb < 10 ? Math.round(mb * 10) / 10 : Math.round(mb);
  return `${rounded.toLocaleString("es-CO")} MB`;
}
