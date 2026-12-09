import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";

import { useContainer } from "@/core/use-container";
import { PLAYBACK_QUERY_KEY } from "@/shared/lib/student-session";

import {
  newUploadAttempt,
  uploadVideo,
  type UploadAttempt,
} from "../application/use-cases/upload-video";
import type { UploadProgress } from "../domain/upload";

import { videoKey } from "./use-video-mutations";

export type UploadState =
  | { phase: "idle" }
  | { phase: "uploading"; progress: UploadProgress | null }
  | { phase: "completing" }
  | { phase: "done" }
  | { phase: "failed"; error: unknown; progress: UploadProgress | null; fileSent: boolean };

/**
 * Sube el archivo de un video y deja reanudar. Mientras sube, avisar antes de cerrar la pestaña
 * («No cierres esta pestaña»): el navegador es quien manda los bytes al proveedor. Salir de la
 * página dentro del panel detiene la subida (no sigue a escondidas compitiendo con otra); al
 * volver, la página dice que quedó sin terminar.
 */
export function useVideoUpload(videoId: string) {
  const { videos, videoUploader } = useContainer();
  const queryClient = useQueryClient();
  const [state, setState] = useState<UploadState>({ phase: "idle" });
  const attempt = useRef<UploadAttempt>(newUploadAttempt());
  const file = useRef<File | null>(null);
  const lastProgress = useRef<UploadProgress | null>(null);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const busy = state.phase === "uploading" || state.phase === "completing";
  useEffect(() => {
    if (!busy) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  const run = useCallback(async () => {
    if (!file.current) return;
    // Sin firma (la anterior se rechazó) se empieza de cero: el progreso viejo ya no vale.
    if (!attempt.current.ticket) lastProgress.current = null;
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setState({ phase: "uploading", progress: lastProgress.current });
    try {
      const video = await uploadVideo(
        { videos, uploader: videoUploader },
        {
          videoId,
          file: file.current,
          attempt: attempt.current,
          now: new Date(),
          onProgress: (progress) => {
            lastProgress.current = progress;
            setState({ phase: "uploading", progress });
          },
          onFileSent: () => setState({ phase: "completing" }),
          signal: current.signal,
        },
      );
      queryClient.setQueryData(videoKey(videoId), video);
      // La vista previa no debe seguir con la firma de la versión anterior.
      queryClient.removeQueries({ queryKey: [...PLAYBACK_QUERY_KEY, videoId] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "videos"] });
      setState({ phase: "done" });
    } catch (error) {
      if (current.signal.aborted) return;
      setState({
        phase: "failed",
        error,
        progress: lastProgress.current,
        fileSent: attempt.current.fileSent,
      });
    }
  }, [videos, videoUploader, videoId, queryClient]);

  /** Empieza con un archivo nuevo (descarta lo que quedó de un intento anterior). */
  const start = useCallback(
    (selected: File) => {
      file.current = selected;
      attempt.current = newUploadAttempt();
      lastProgress.current = null;
      void run();
    },
    [run],
  );

  /** «Reanudar»: mismo archivo, sigue desde donde quedó. */
  const resume = useCallback(() => void run(), [run]);

  const reset = useCallback(() => {
    file.current = null;
    attempt.current = newUploadAttempt();
    lastProgress.current = null;
    setState({ phase: "idle" });
  }, []);

  return { state, start, resume, reset, fileName: file.current?.name ?? null };
}
