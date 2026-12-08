import type { VideoUploader } from "@/features/admin/videos/application/ports";
import type { UploadProgress, UploadTicket } from "@/features/admin/videos/domain/upload";
import { AppError } from "@/shared/domain/errors";

export function sampleTicket(overrides: Partial<UploadTicket> = {}): UploadTicket {
  return {
    uploadId: "6f0e8a52-3d1b-4c7e-9a55-0b8f7c2d1e3a",
    provider: "bunny",
    method: "tus",
    endpoint: "https://video.bunnycdn.com/tusupload",
    headers: {
      AuthorizationSignature: "firma",
      AuthorizationExpire: "1765220400",
      VideoId: "6f0e8a52-3d1b-4c7e-9a55-0b8f7c2d1e3a",
      LibraryId: "12345",
    },
    metadata: { title: "BOX-GOL-001 · Golpe recto" },
    expiresAt: new Date("2026-12-08T19:00:00Z"),
    ...overrides,
  };
}

type FakeUploaderOptions = {
  /** Byte en el que se corta cada intento sucesivo (como una red que se cae a mitad). */
  failAt?: (number | undefined)[];
  /** Errores sucesivos antes de enviar nada; `undefined` = ese intento sale bien. */
  errors?: (Error | undefined)[];
  /** Si se da, cada intento se detiene a la mitad hasta que la promesa se resuelve. */
  gate?: Promise<void>;
};

/**
 * Proveedor de video en memoria (en local no hay credenciales de Bunny). Como TUS, recuerda hasta
 * dónde llegó cada subida (`uploadId`) y un nuevo intento sigue desde ahí.
 */
export class FakeVideoUploader implements VideoUploader {
  readonly calls: { file: File; ticket: UploadTicket; startedAt: number }[] = [];
  private readonly offsets = new Map<string, number>();
  private readonly failAt: (number | undefined)[];
  private readonly errors: (Error | undefined)[];
  private readonly gate: Promise<void> | undefined;

  constructor({ failAt = [], errors = [], gate }: FakeUploaderOptions = {}) {
    this.failAt = failAt;
    this.errors = errors;
    this.gate = gate;
  }

  async upload(
    file: File,
    ticket: UploadTicket,
    onProgress: (progress: UploadProgress) => void,
    signal?: AbortSignal,
  ): Promise<void> {
    const attempt = this.calls.length;
    let offset = this.offsets.get(ticket.uploadId) ?? 0;
    this.calls.push({ file, ticket, startedAt: offset });
    const error = this.errors[attempt];
    if (error) throw error;

    const total = file.size;
    const cut = this.failAt[attempt];
    const step = Math.max(1, Math.ceil(total / 4));
    while (offset < total) {
      if (signal?.aborted) throw new AppError("UPLOAD_ABORTED", 0);
      const next = Math.min(total, offset + step);
      if (cut !== undefined && next > cut) {
        this.offsets.set(ticket.uploadId, cut);
        onProgress({ bytesSent: cut, bytesTotal: total });
        throw new AppError("UPLOAD_FAILED", 0, "Se cortó la conexión");
      }
      offset = next;
      this.offsets.set(ticket.uploadId, offset);
      onProgress({ bytesSent: offset, bytesTotal: total });
      if (this.gate && offset >= total / 2 && offset < total) await this.gate;
      await Promise.resolve();
    }
  }
}
