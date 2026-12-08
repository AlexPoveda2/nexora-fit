"use client";

import { CircleCheck, RotateCcw, Upload } from "lucide-react";
import { useRef } from "react";

import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Progress } from "@/shared/ui/progress";

import {
  formatMegabytes,
  progressPercent,
  type UploadProgress as Progressed,
} from "../domain/upload";
import type { VideoDetail } from "../domain/video";

import { useVideoUpload } from "./use-video-upload";

/** Qué dice la sección según el estado del video y de su última subida. */
function fileStatus(video: VideoDetail): string {
  if (video.status === "ready") {
    if (video.uploadStatus === "uploading" || video.uploadStatus === "processing") {
      return `Versión ${video.version}. Hay una versión nueva en proceso; mientras tanto se ve esta.`;
    }
    if (video.uploadStatus === "failed") {
      return `Versión ${video.version}. La versión nueva no se pudo procesar; se sigue viendo esta.`;
    }
    return `Versión ${video.version}, lista para ver.`;
  }
  if (video.status === "processing") {
    return "Bunny lo está procesando. Queda listo en unos minutos; esta página se actualiza sola.";
  }
  if (video.status === "failed") return "Bunny no pudo procesar el archivo. Súbelo de nuevo.";
  if (video.uploadStatus === "uploading") {
    return "Una subida quedó sin terminar (se cortó o fue en otra pestaña). Súbelo de nuevo.";
  }
  return "Todavía no tiene archivo.";
}

/**
 * Subir o reemplazar el archivo del video (TF-34). El navegador sube directo a Bunny por TUS con
 * la firma de la API; al terminar se confirma y el video pasa a procesarse. Mientras sube, la
 * barra con el porcentaje y «No cierres esta pestaña»; si falla, «Reanudar» sigue desde donde
 * quedó (spec UploadProgress).
 */
export function VideoUploadPanel({ video }: { video: VideoDetail }) {
  const upload = useVideoUpload(video.id);
  const input = useRef<HTMLInputElement>(null);
  const { state } = upload;
  const replacing = video.status === "ready";

  function pickFile() {
    input.current?.click();
  }

  function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Vacía el campo: elegir el mismo archivo otra vez también dispara el cambio.
    event.target.value = "";
    if (file) upload.start(file);
  }

  const fileInput = (
    <input
      ref={input}
      type="file"
      accept="video/*"
      className="sr-only"
      tabIndex={-1}
      aria-hidden
      onChange={handleFile}
    />
  );

  if (state.phase === "uploading" || state.phase === "completing") {
    return (
      <Section>
        <UploadProgress
          fileName={upload.fileName}
          progress={state.phase === "uploading" ? state.progress : null}
          completing={state.phase === "completing"}
        />
      </Section>
    );
  }

  if (state.phase === "failed") {
    const code = state.error instanceof AppError ? state.error.code : null;
    // Un archivo que no es video, una subida que no llegó a empezar o una que el proveedor rechazó
    // no se reanudan.
    const canResume =
      code !== "INVALID_VIDEO_FILE" && code !== "UPLOAD_REJECTED" && state.progress !== null;
    return (
      <Section>
        {/* A mitad no se muestra el porcentaje: cuenta lo que el navegador envió, no lo que llegó. */}
        {state.fileSent ? (
          <UploadProgress fileName={upload.fileName} progress={state.progress} stopped="sent" />
        ) : null}
        <FieldError id="video-subida-error">{errorMessage(state.error)}</FieldError>
        <div className="flex flex-col gap-3 sm:flex-row">
          {canResume ? (
            <Button onClick={upload.resume}>
              <RotateCcw aria-hidden />
              Reanudar
            </Button>
          ) : (
            <Button onClick={() => (code === "INVALID_VIDEO_FILE" ? pickFile() : upload.resume())}>
              {code === "INVALID_VIDEO_FILE"
                ? "Elegir otro archivo"
                : code === "UPLOAD_REJECTED"
                  ? "Empezar de nuevo"
                  : "Intentar de nuevo"}
            </Button>
          )}
          {canResume ? (
            <Button variant="outline" onClick={pickFile}>
              Elegir otro archivo
            </Button>
          ) : null}
        </div>
        {fileInput}
      </Section>
    );
  }

  return (
    <Section>
      {state.phase === "done" ? (
        <p role="status" className="text-success flex items-start gap-2">
          <CircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
          Subido. {fileStatus(video)}
        </p>
      ) : (
        <p className="text-muted-foreground text-sm">{fileStatus(video)}</p>
      )}
      <Button
        variant={replacing ? "outline" : "default"}
        className="w-full sm:w-fit"
        onClick={pickFile}
      >
        <Upload aria-hidden />
        {replacing
          ? "Subir una versión nueva"
          : video.status === "draft" && video.uploadStatus === null
            ? "Subir video"
            : "Subir otro archivo"}
      </Button>
      {replacing ? (
        <p className="text-muted-foreground text-sm">
          La versión actual se sigue viendo hasta que la nueva esté lista.
        </p>
      ) : null}
      {fileInput}
    </Section>
  );
}

function Section({ children }: { children: React.ReactNode }) {
  return (
    <section aria-labelledby="video-archivo" className="flex flex-col items-start gap-3">
      <h2 id="video-archivo" className="text-xl font-medium">
        Archivo
      </h2>
      {children}
    </section>
  );
}

type UploadProgressProps = {
  fileName: string | null;
  progress: Progressed | null;
  completing?: boolean;
  /** Se detuvo con el archivo ya en el proveedor: falta confirmar. */
  stopped?: "sent";
};

/**
 * Spec UploadProgress: barra con porcentaje, megas y «No cierres esta pestaña». El 100 % solo se
 * muestra cuando el proveedor confirmó el último byte: el progreso del navegador cuenta lo enviado.
 */
function UploadProgress({ fileName, progress, completing = false, stopped }: UploadProgressProps) {
  const arrived = completing || stopped === "sent";
  const percent = arrived ? 100 : progress ? progressPercent(progress) : 0;
  const label = completing
    ? "Confirmando la subida…"
    : stopped === "sent"
      ? "El archivo llegó; falta confirmar la subida"
      : `Subiendo${fileName ? ` ${fileName}` : ""}`;

  return (
    <div className="flex w-full max-w-xl flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <p className="min-w-0 truncate font-medium" id="video-subida-etiqueta">
          {label}
        </p>
        <p className="font-medium tabular-nums" aria-hidden>
          {percent} %
        </p>
      </div>
      <Progress value={percent} aria-labelledby="video-subida-etiqueta" />
      {progress && !stopped && !completing ? (
        <p className="text-muted-foreground text-sm tabular-nums">
          {formatMegabytes(progress.bytesSent)} de {formatMegabytes(progress.bytesTotal)}
        </p>
      ) : null}
      {!stopped ? (
        <p className="text-sm font-medium" role="status">
          No cierres esta pestaña.
        </p>
      ) : null}
    </div>
  );
}
