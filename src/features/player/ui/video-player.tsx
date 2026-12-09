"use client";

import { Maximize, Minimize, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useContainer } from "@/core/use-container";
import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { cn } from "@/shared/lib/utils";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";

import { usePlayback } from "./use-playback";
import { Watermark } from "./watermark";

type VideoPlayerProps = {
  videoId: string;
  title: string;
  /** Miniatura firmada que ya trae la rutina (`videos[].poster_url`), para antes de reproducir. */
  posterUrl?: string | null;
  /** Empieza a pedir y reproducir al montarse (el modal se abre con el ▶ de la persona). */
  autoPlay?: boolean;
  className?: string;
};

/** Con acceso, pero el video no tiene una versión lista (404 de `playback`, endpoints §8). */
const NOT_READY = "Este video todavía no está disponible. Intenta más tarde.";

function playerErrorMessage(error: unknown): string {
  if (error instanceof AppError && error.code === "NOT_FOUND") return NOT_READY;
  return errorMessage(error);
}

const ROUND_BUTTON =
  "bg-negro/60 text-blanco hover:bg-negro/80 focus-visible:ring-ring/50 flex items-center justify-center rounded-full outline-none focus-visible:ring-3";

/**
 * Reproductor (spec `VideoPlayer`, guía §9.4): 16:9 en negro. Pide `playback` cuando la persona
 * pulsa ▶ (o al abrir el modal), conecta la fuente con el `MediaEngine` del contenedor y dibuja la
 * marca de agua si la API la manda (`null` en la muestra gratis).
 *
 * Barreras blandas (planeación §7.7): `controlsList="nodownload"`, sin menú contextual, sin
 * imagen en imagen ni transmisión a otra pantalla. La pantalla completa nativa del `<video>` se
 * cambia por una del contenedor, para que la marca de agua siga encima (en iPhone, Safari usa la
 * suya y la marca no se ve: no se puede evitar).
 */
export function VideoPlayer({
  videoId,
  title,
  posterUrl = null,
  autoPlay = false,
  className,
}: VideoPlayerProps) {
  const { mediaEngine } = useContainer();
  const [requested, setRequested] = useState(autoPlay);
  const playback = usePlayback(videoId, requested);
  const [mediaError, setMediaError] = useState<AppError | null>(null);
  // Cada «Reintentar» vuelve a conectar aunque la firma nueva sea igual a la anterior.
  const [attempt, setAttempt] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const data = playback.data;

  useEffect(() => {
    const video = videoRef.current;
    if (!data || !video) return;
    // Solo se llega aquí después de un ▶ de la persona. Se da play cuando la fuente ya cargó: antes,
    // el navegador puede rechazarlo. Si no deja reproducir sin un toque directo (iPhone), quedan
    // los controles.
    const play = () => void video.play()?.catch(() => {});
    video.addEventListener("loadedmetadata", play, { once: true });
    const attachment = mediaEngine.attach(video, data.sources, setMediaError);
    return () => {
      video.removeEventListener("loadedmetadata", play);
      attachment.detach();
    };
  }, [data, mediaEngine, attempt]);

  function retry() {
    setMediaError(null);
    // La firma pudo vencer: se pide otra y, con ella, se vuelve a conectar (aunque llegue igual).
    void playback.refetch().then(() => setAttempt((value) => value + 1));
  }

  // Con la firma en mano, el `<video>` sigue montado aunque falle (el error va encima): así el
  // efecto suelta la fuente al reintentar o al cerrar.
  const error = mediaError ?? playback.error;

  return (
    <div
      ref={containerRef}
      data-slot="video-player"
      className={cn(
        "dark bg-negro text-blanco relative aspect-video w-full overflow-hidden rounded-lg",
        className,
      )}
      onContextMenu={(event) => event.preventDefault()}
    >
      {data ? (
        <>
          <video
            ref={videoRef}
            className="size-full object-contain"
            controls
            playsInline
            preload="metadata"
            poster={data.posterUrl ?? posterUrl ?? undefined}
            controlsList="nodownload nofullscreen noremoteplayback"
            disablePictureInPicture
            disableRemotePlayback
            aria-label={title}
            onContextMenu={(event) => event.preventDefault()}
          />
          {data.watermark ? <Watermark text={data.watermark} /> : null}
          <FullscreenButton target={containerRef} />
          {error ? (
            <ErrorState
              className="bg-negro absolute inset-0 justify-center"
              message={playerErrorMessage(error)}
              onRetry={retry}
            />
          ) : null}
        </>
      ) : error ? (
        <ErrorState
          className="absolute inset-0 justify-center"
          message={playerErrorMessage(error)}
          onRetry={retry}
        />
      ) : requested ? (
        <Skeleton
          className="absolute inset-0 rounded-none"
          role="status"
          aria-label={`Cargando ${title}`}
        />
      ) : (
        <>
          {posterUrl ? (
            // Miniatura firmada de Bunny: no pasa por next/image (su dominio no está en
            // images.remotePatterns y la firma cambia cada vez).
            // eslint-disable-next-line @next/next/no-img-element
            <img src={posterUrl} alt="" className="absolute inset-0 size-full object-cover" />
          ) : null}
          <button
            type="button"
            className={cn(ROUND_BUTTON, "absolute inset-0 m-auto size-16")}
            aria-label={`Reproducir ${title}`}
            onClick={() => setRequested(true)}
          >
            <Play className="size-7 fill-current" aria-hidden />
          </button>
        </>
      )}
    </div>
  );
}

/** Pantalla completa del contenedor (video + marca). Oculto donde no hay API de pantalla completa. */
function FullscreenButton({ target }: { target: React.RefObject<HTMLDivElement | null> }) {
  const [supported, setSupported] = useState(false);
  const [active, setActive] = useState(false);

  useEffect(() => {
    setSupported(document.fullscreenEnabled === true);
    const onChange = () => setActive(document.fullscreenElement === target.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [target]);

  if (!supported) return null;
  return (
    <button
      type="button"
      className={cn(ROUND_BUTTON, "absolute top-2 right-2 size-11")}
      aria-label={active ? "Salir de pantalla completa" : "Pantalla completa"}
      onClick={() => {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void target.current?.requestFullscreen();
      }}
    >
      {active ? (
        <Minimize className="size-5" aria-hidden />
      ) : (
        <Maximize className="size-5" aria-hidden />
      )}
    </button>
  );
}
