import type { DetailedError, Upload, UploadOptions } from "tus-js-client";

import { AppError } from "@/shared/domain/errors";

import type { VideoUploader } from "../application/ports";
import type { UploadProgress, UploadTicket } from "../domain/upload";

// 50 MB por PATCH: menos pedidos en videos grandes y, si un trozo se corta, se repite poco.
const CHUNK_SIZE = 50 * 1024 * 1024;
// Reintentos propios de tus-js-client ante cortes de red (luego decide la persona: «Reanudar»).
const RETRY_DELAYS = [0, 3_000, 10_000];

type UploadLike = Pick<
  Upload,
  "start" | "abort" | "findPreviousUploads" | "resumeFromPreviousUpload"
>;
type UploadFactory = (file: File, options: UploadOptions) => Promise<UploadLike>;

// tus-js-client se carga al subir: así no viaja en el JS de las demás páginas (el contenedor se
// crea en todas) ni en el bundle del servidor.
const createTusUpload: UploadFactory = async (file, options) => {
  const { Upload: TusUpload } = await import("tus-js-client");
  return new TusUpload(file, options);
};

/**
 * Como tus-js-client, salvo que no se rinde por `navigator.onLine === false`: un corte de wifi de
 * unos segundos se reintenta en vez de fallar de una. No reintenta un rechazo (4xx) del proveedor,
 * salvo 409 y 423 (desfase de offset o subida bloqueada un momento).
 */
function shouldRetry(error: DetailedError): boolean {
  const status = error.originalResponse?.getStatus() ?? 0;
  return status < 400 || status >= 500 || status === 409 || status === 423;
}

function statusOf(error: Error | DetailedError): number {
  return "originalResponse" in error ? (error.originalResponse?.getStatus() ?? 0) : 0;
}

/**
 * Sube a Bunny Stream por TUS (tus-js-client), directo desde el navegador con la firma de la API
 * (endpoints §10.4). La huella de cada subida incluye el `uploadId`: reanudar solo retoma la misma
 * subida (mismo video de Bunny y misma firma), nunca la de otro video con el mismo archivo.
 */
export class TusVideoUploader implements VideoUploader {
  constructor(private readonly createUpload: UploadFactory = createTusUpload) {}

  upload(
    file: File,
    ticket: UploadTicket,
    onProgress: (progress: UploadProgress) => void,
    signal?: AbortSignal,
  ): Promise<void> {
    if (ticket.method !== "tus") {
      // El contrato prevé R2 con PUT firmados; este adaptador solo habla TUS.
      return Promise.reject(
        new AppError("UPLOAD_UNSUPPORTED", 0, `Método de subida no soportado: ${ticket.method}`),
      );
    }
    if (signal?.aborted) return Promise.reject(new AppError("UPLOAD_ABORTED", 0));

    return new Promise<void>((resolve, reject) => {
      let settled = false;
      const finish = (error?: AppError) => {
        if (settled) return;
        settled = true;
        signal?.removeEventListener("abort", onAbort);
        if (error) reject(error);
        else resolve();
      };
      let upload: UploadLike | null = null;

      function onAbort() {
        // Sin terminar la subida en el servidor: así se puede reanudar después.
        void upload?.abort(false);
        finish(new AppError("UPLOAD_ABORTED", 0));
      }
      signal?.addEventListener("abort", onAbort, { once: true });

      const options: UploadOptions = {
        endpoint: ticket.endpoint,
        headers: ticket.headers,
        metadata: { ...ticket.metadata, filetype: file.type || "video/mp4" },
        chunkSize: CHUNK_SIZE,
        retryDelays: RETRY_DELAYS,
        onShouldRetry: shouldRetry,
        fingerprint: async () => `nxf-video-${ticket.uploadId}-${file.size}-${file.lastModified}`,
        removeFingerprintOnSuccess: true,
        onProgress: (bytesSent, bytesTotal) => {
          if (!settled) onProgress({ bytesSent, bytesTotal });
        },
        onSuccess: () => finish(),
        onError: (error) => finish(new AppError("UPLOAD_FAILED", statusOf(error), error.message)),
      };

      this.createUpload(file, options)
        .then(async (created) => {
          upload = created;
          // Si esta misma subida ya había empezado (en esta pestaña o antes de recargar), sigue
          // desde el último byte que el proveedor confirmó.
          const previous = await created.findPreviousUploads().catch(() => []);
          if (settled) return;
          if (previous[0]) created.resumeFromPreviousUpload(previous[0]);
          created.start();
        })
        .catch((error: Error) => finish(new AppError("UPLOAD_FAILED", 0, error.message)));
    });
  }
}
