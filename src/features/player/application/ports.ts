import type { AppError } from "@/shared/domain/errors";

import type { Playback, VideoSource } from "../domain/playback";

/** Firma de reproducción de un video (`GET /videos/{id}/playback`). */
export interface PlaybackRepository {
  /**
   * La URL firmada (2 h) y la marca de agua. Sirve sin sesión (muestra gratis), con la del alumno o
   * con la del admin; nunca responde 401. Falla con `NO_ACCESS` (403: sin acceso, exista o no el
   * video), `NOT_FOUND` (404: con acceso, pero sin una versión lista) o
   * `VIDEO_PROVIDER_UNAVAILABLE` (503: Bunny sin configurar, lo normal en local).
   */
  get(videoId: string): Promise<Playback>;
}

/** Un video conectado a su fuente. `detach` suelta la fuente y libera lo que haya creado. */
export interface MediaAttachment {
  detach(): void;
}

/**
 * Conecta un `<video>` a sus fuentes sin que la UI sepa si es HLS (hls.js o nativo en Safari) o
 * MP4, ni de qué proveedor viene (guía front §9.4). Cada `attach` devuelve su propio `detach`:
 * dos reproductores en la misma página no comparten estado.
 */
export interface MediaEngine {
  /**
   * Empieza a cargar la fuente en `video` (no la reproduce: eso lo decide la persona). `onError`
   * recibe `PLAYBACK_FAILED` si la fuente no se puede reproducir, `PLAYBACK_UNSUPPORTED` si el
   * navegador no reproduce ninguna fuente o `NETWORK_ERROR` si no se pudo bajar el reproductor. El
   * status de `PLAYBACK_FAILED` es el HTTP cuando se conoce (403: la firma venció) y 0 si no (HLS
   * nativo y MP4 no lo dicen): ante cualquier `PLAYBACK_FAILED`, la UI vuelve a pedir `playback`.
   * El mensaje nunca lleva la URL.
   */
  attach(
    video: HTMLVideoElement,
    sources: VideoSource[],
    onError: (error: AppError) => void,
  ): MediaAttachment;
}
