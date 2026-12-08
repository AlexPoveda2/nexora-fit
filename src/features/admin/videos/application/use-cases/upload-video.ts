import { AppError } from "@/shared/domain/errors";

import {
  checkVideoFile,
  isTicketUsable,
  type UploadProgress,
  type UploadTicket,
} from "../../domain/upload";
import type { VideoDetail } from "../../domain/video";
import type { VideosRepository, VideoUploader } from "../ports";

/**
 * Lo que ya se logró en una subida, para reanudarla sin repetir pasos: la firma pedida a la API
 * (sirve 4 h) y si el archivo ya llegó completo al proveedor. La UI la guarda entre intentos.
 */
export type UploadAttempt = { ticket: UploadTicket | null; fileSent: boolean };

export function newUploadAttempt(): UploadAttempt {
  return { ticket: null, fileSent: false };
}

export type UploadVideoInput = {
  videoId: string;
  file: File;
  attempt: UploadAttempt;
  now: Date;
  onProgress: (progress: UploadProgress) => void;
  /**
   * El proveedor confirmó el último byte (falta `upload/complete`). El progreso no basta para
   * saberlo: cuenta lo que el navegador envió, no lo que el proveedor recibió.
   */
  onFileSent?: () => void;
  signal?: AbortSignal;
};

/**
 * Sube el archivo de un video (endpoints §10.4): pide la firma, sube directo al proveedor y avisa
 * con `upload/complete`. Llamarla otra vez con el mismo `attempt` reanuda: reutiliza la firma si
 * no está por vencer (el proveedor sigue desde el último byte) y, si el archivo ya había llegado,
 * solo confirma. Si el proveedor rechazó la subida falla con `UPLOAD_REJECTED`: el siguiente
 * intento empieza de cero.
 */
export async function uploadVideo(
  { videos, uploader }: { videos: VideosRepository; uploader: VideoUploader },
  { videoId, file, attempt, now, onProgress, onFileSent, signal }: UploadVideoInput,
): Promise<VideoDetail> {
  checkVideoFile(file);
  if (!attempt.fileSent) {
    if (!attempt.ticket || !isTicketUsable(attempt.ticket, now)) {
      attempt.ticket = await videos.startUpload(videoId);
    }
    try {
      await uploader.upload(file, attempt.ticket, onProgress, signal);
    } catch (error) {
      // El proveedor rechazó la subida (firma vencida, subida reemplazada): no se puede seguir;
      // el próximo intento pide otra firma y empieza de cero.
      if (error instanceof AppError && error.status >= 400 && error.status < 500) {
        attempt.ticket = null;
        throw new AppError("UPLOAD_REJECTED", error.status, error.message);
      }
      throw error;
    }
    attempt.fileSent = true;
  }
  onFileSent?.();
  return videos.completeUpload(videoId, attempt.ticket!.uploadId);
}
