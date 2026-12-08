import { Upload, type DetailedError, type UploadOptions } from "tus-js-client";

import { AppError } from "@/shared/domain/errors";

import type { VideoUploader } from "../application/ports";
import type { UploadProgress, UploadTicket } from "../domain/upload";

// 50 MB por PATCH: menos pedidos en videos grandes y, si un trozo se corta, se repite poco.
const CHUNK_SIZE = 50 * 1024 * 1024;
// Reintentos propios de tus-js-client ante cortes de red (luego decide la persona: «Reanudar»).
const RETRY_DELAYS = [0, 3_000, 10_000];

type UploadFactory = (
  file: File,
  options: UploadOptions,
) => Pick<Upload, "start" | "abort" | "findPreviousUploads" | "resumeFromPreviousUpload">;

function statusOf(error: Error | DetailedError): number {
  return "originalResponse" in error ? (error.originalResponse?.getStatus() ?? 0) : 0;
}

/**
 * Sube a Bunny Stream por TUS (tus-js-client), directo desde el navegador con la firma de la API
 * (endpoints §10.4). La huella de cada subida incluye el `uploadId`: reanudar solo retoma la misma
 * subida (mismo video de Bunny y misma firma), nunca la de otro video con el mismo archivo.
 */
export class TusVideoUploader implements VideoUploader {
  constructor(
    private readonly createUpload: UploadFactory = (file, options) => new Upload(file, options),
  ) {}

  upload(
    file: File,
    ticket: UploadTicket,
    onProgress: (progress: UploadProgress) => void,
    signal?: AbortSignal,
  ): Promise<void> {
    if (ticket.method !== "tus") {
      // El contrato prevé R2 con PUT firmados; este adaptador solo habla TUS.
      return Promise.reject(
        new AppError("UPLOAD_FAILED", 0, `Método de subida no soportado: ${ticket.method}`),
      );
    }
    if (signal?.aborted) return Promise.reject(new AppError("UPLOAD_ABORTED", 0));

    return new Promise<void>((resolve, reject) => {
      const upload = this.createUpload(file, {
        endpoint: ticket.endpoint,
        headers: ticket.headers,
        metadata: { ...ticket.metadata, filetype: file.type || "video/mp4" },
        chunkSize: CHUNK_SIZE,
        retryDelays: RETRY_DELAYS,
        fingerprint: async () => `nxf-video-${ticket.uploadId}-${file.size}-${file.lastModified}`,
        removeFingerprintOnSuccess: true,
        onProgress: (bytesSent, bytesTotal) => onProgress({ bytesSent, bytesTotal }),
        onSuccess: () => {
          signal?.removeEventListener("abort", onAbort);
          resolve();
        },
        onError: (error) => {
          signal?.removeEventListener("abort", onAbort);
          reject(new AppError("UPLOAD_FAILED", statusOf(error), error.message));
        },
      });

      function onAbort() {
        // Sin terminar la subida en el servidor: así se puede reanudar después.
        void upload.abort(false);
        reject(new AppError("UPLOAD_ABORTED", 0));
      }
      signal?.addEventListener("abort", onAbort, { once: true });

      // Si esta misma subida ya había empezado (en esta pestaña o antes de recargar), sigue desde
      // el último byte que el proveedor confirmó.
      upload
        .findPreviousUploads()
        .then((previous) => {
          if (signal?.aborted) return;
          if (previous[0]) upload.resumeFromPreviousUpload(previous[0]);
          upload.start();
        })
        .catch(() => upload.start());
    });
  }
}
