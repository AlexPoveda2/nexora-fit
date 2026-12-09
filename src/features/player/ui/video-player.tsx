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

/**
 * Mensajes del reproductor que dicen «video» y no «plan»: con acceso pero sin una versión lista
 * (404 de `playback`, endpoints §8) o sin acceso (403, también en técnicas y en la muestra).
 */
const PLAYER_MESSAGES: Record<string, string> = {
  NOT_FOUND: "Este video todavía no está disponible. Intenta más tarde.",
  NO_ACCESS: "No tienes acceso a este video.",
};

function playerErrorMessage(error: unknown): string {
  return (error instanceof AppError && PLAYER_MESSAGES[error.code]) || errorMessage(error);
}

/**
 * Sin acceso o sin versión lista (`playback` responde 403/404) no cambian al repetir: no se ofrece
 * «Reintentar». Un `PLAYBACK_FAILED` sí (aunque traiga 403: la firma venció y se pide otra).
 */
function canRetry(error: unknown): boolean {
  return !(error instanceof AppError && (error.code === "NO_ACCESS" || error.code === "NOT_FOUND"));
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
 * cambia por una del contenedor, para que la marca de agua siga encima: Chrome oculta el botón
 * nativo (`nofullscreen`) y en Firefox, que lo muestra, se pasa al contenedor apenas entra. Lo que
 * no se puede evitar: la pantalla completa propia de Safari (iPhone y Mac) y el botón de imagen en
 * imagen de Firefox, que ignora `disablePictureInPicture`; ahí la marca no se ve.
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
  // Una miniatura firmada puede llegar vencida (p. ej. en una página guardada por ISR).
  const [posterFailed, setPosterFailed] = useState(false);
  const playback = usePlayback(videoId, requested);
  // Error de la reproducción, o de pedir otra firma con «Reintentar».
  const [mediaError, setMediaError] = useState<unknown>(null);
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
    // La firma pudo vencer: se pide otra. Si llega distinta, el efecto vuelve a conectar solo; si
    // llega igual, se fuerza. Si falla, se muestra ese error.
    void playback.refetch().then((result) => {
      if (result.isError) setMediaError(result.error);
      else if (result.data === data) setAttempt((value) => value + 1);
    });
  }

  // Con la firma en mano, el `<video>` sigue montado aunque falle (el error va encima): así el
  // efecto suelta la fuente al reintentar o al cerrar. El error de la consulta solo cuenta si
  // todavía no hay firma.
  const error = data ? mediaError : (mediaError ?? playback.error);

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
          <FullscreenButton target={containerRef} video={videoRef} />
          {error ? (
            <ErrorState
              className="bg-negro absolute inset-0 justify-center"
              message={playerErrorMessage(error)}
              onRetry={canRetry(error) ? retry : undefined}
            />
          ) : null}
        </>
      ) : error ? (
        <ErrorState
          className="absolute inset-0 justify-center"
          message={playerErrorMessage(error)}
          onRetry={canRetry(error) ? retry : undefined}
        />
      ) : requested ? (
        <Skeleton
          className="absolute inset-0 rounded-none"
          role="status"
          aria-label={`Cargando ${title}`}
        />
      ) : (
        <>
          {posterUrl && !posterFailed ? (
            // Miniatura firmada de Bunny: no pasa por next/image (su dominio no está en
            // images.remotePatterns y la firma cambia cada vez).
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={posterUrl}
              alt=""
              className="absolute inset-0 size-full object-cover"
              onError={() => setPosterFailed(true)}
            />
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

/**
 * Pantalla completa del contenedor (video + marca). Oculto donde no hay API de pantalla completa.
 * Si el `<video>` entra solo (botón nativo de Firefox), se pasa al contenedor.
 */
function FullscreenButton({
  target,
  video,
}: {
  target: React.RefObject<HTMLDivElement | null>;
  video: React.RefObject<HTMLVideoElement | null>;
}) {
  const [supported, setSupported] = useState(false);
  const [active, setActive] = useState(false);

  useEffect(() => {
    setSupported(document.fullscreenEnabled === true);
    const onChange = () => {
      if (video.current && document.fullscreenElement === video.current) {
        void document
          .exitFullscreen()
          .then(() => target.current?.requestFullscreen())
          .catch(() => {});
        return;
      }
      setActive(document.fullscreenElement === target.current);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [target, video]);

  if (!supported) return null;
  return (
    <button
      type="button"
      className={cn(ROUND_BUTTON, "absolute top-2 right-2 size-11")}
      aria-label={active ? "Salir de pantalla completa" : "Pantalla completa"}
      onClick={() => {
        // Puede negarse (sin permiso en un iframe): no es un error de la página.
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
        else void target.current?.requestFullscreen().catch(() => {});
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
