import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";

import { useContainer } from "@/core/use-container";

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
 * («No cierres esta pestaña»): el navegador es quien manda los bytes al proveedor.
 */
export function useVideoUpload(videoId: string) {
  const { videos, videoUploader } = useContainer();
  const queryClient = useQueryClient();
  const [state, setState] = useState<UploadState>({ phase: "idle" });
  const attempt = useRef<UploadAttempt>(newUploadAttempt());
  const file = useRef<File | null>(null);
  const lastProgress = useRef<UploadProgress | null>(null);

  const busy = state.phase === "uploading" || state.phase === "completing";
  useEffect(() => {
    if (!busy) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  const run = useCallback(async () => {
    if (!file.current) return;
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
        },
      );
      queryClient.setQueryData(videoKey(videoId), video);
      void queryClient.invalidateQueries({ queryKey: ["admin", "videos"] });
      setState({ phase: "done" });
    } catch (error) {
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
