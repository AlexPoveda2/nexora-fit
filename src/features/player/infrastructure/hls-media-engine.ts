import type Hls from "hls.js";
import type { HlsConfig } from "hls.js";

import { AppError } from "@/shared/domain/errors";

import type { MediaAttachment, MediaEngine } from "../application/ports";
import { isHls, type VideoSource } from "../domain/playback";

/** Lo que este adaptador usa de una instancia de hls.js. */
export type HlsInstance = Pick<
  Hls,
  "loadSource" | "attachMedia" | "destroy" | "on" | "recoverMediaError"
>;

/** Lo que este adaptador usa de la clase `Hls` (las pruebas pasan una de mentira). */
export type HlsClass = Pick<typeof Hls, "isSupported" | "Events" | "ErrorTypes"> &
  (new (config: Partial<HlsConfig>) => HlsInstance);

// hls.js se carga al reproducir: así no viaja en el JS de las demás páginas (el contenedor se crea
// en todas) ni en el del servidor. Igual que tus-js-client en el panel.
const loadHlsJs = async (): Promise<HlsClass> => (await import("hls.js")).default;

// Sin registros de hls.js: sus mensajes pueden llevar la URL firmada.
const HLS_CONFIG: Partial<HlsConfig> = { debug: false };

const failed = (status = 0) => new AppError("PLAYBACK_FAILED", status);

/** Suelta la fuente del `<video>` para que el navegador deje de descargarla. */
function clearSource(video: HTMLVideoElement) {
  video.removeAttribute("src");
  try {
    video.load();
  } catch {
    // jsdom no implementa load(); en el navegador vacía el búfer.
  }
}

/**
 * Reproduce HLS con hls.js (Media Source Extensions: Chrome, Firefox, Android y Safari desde iOS
 * 17.1) y, donde no hay MSE, con el HLS nativo del navegador (Safari viejo en iPhone). Se prefiere
 * hls.js porque algunos Android dicen «maybe» a HLS nativo y luego no lo reproducen. Un MP4 (R2)
 * va directo al `<video>`.
 */
export class HlsMediaEngine implements MediaEngine {
  constructor(private readonly loadHls: () => Promise<HlsClass> = loadHlsJs) {}

  attach(
    video: HTMLVideoElement,
    sources: VideoSource[],
    onError: (error: AppError) => void,
  ): MediaAttachment {
    const source = sources.find(isHls) ?? sources[0];
    if (!source) {
      onError(failed());
      return { detach: () => {} };
    }
    if (!isHls(source)) return attachNative(video, source.url, onError);
    const file = sources.find((other) => !isHls(other));

    let detached = false;
    let hls: HlsInstance | null = null;
    let native: MediaAttachment | null = null;

    const start = (Hls: HlsClass) => {
      if (detached) return;
      if (!Hls.isSupported()) {
        if (video.canPlayType("application/vnd.apple.mpegurl")) {
          native = attachNative(video, source.url, onError);
        } else if (file) {
          native = attachNative(video, file.url, onError);
        } else {
          onError(new AppError("PLAYBACK_UNSUPPORTED", 0));
        }
        return;
      }
      let setupFailed = false;
      try {
        hls = new Hls(HLS_CONFIG);
        let mediaRecoveries = 0;
        // hls.js ya reintenta solo lo que se recupera. Un error fatal del decodificador o del
        // búfer se intenta salvar una vez (receta de hls.js); los demás (p. ej. 403 porque la
        // firma venció) se avisan con el status, sin la URL.
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (!data.fatal) return;
          if (data.type === Hls.ErrorTypes.MEDIA_ERROR && mediaRecoveries < 1) {
            mediaRecoveries += 1;
            hls?.recoverMediaError();
            return;
          }
          onError(failed(data.response?.code ?? 0));
        });
        hls.loadSource(source.url);
        hls.attachMedia(video);
      } catch {
        setupFailed = true;
      }
      if (setupFailed) onError(failed());
    };

    this.loadHls().then(start, () => {
      // No se pudo bajar hls.js (red).
      if (!detached) onError(new AppError("NETWORK_ERROR", 0));
    });

    return {
      detach: () => {
        detached = true;
        if (hls) {
          hls.destroy();
          hls = null;
        }
        native?.detach();
        clearSource(video);
      },
    };
  }
}

function attachNative(
  video: HTMLVideoElement,
  url: string,
  onError: (error: AppError) => void,
): MediaAttachment {
  const handleError = () => onError(failed());
  video.addEventListener("error", handleError);
  video.src = url;
  return {
    detach: () => {
      video.removeEventListener("error", handleError);
      clearSource(video);
    },
  };
}
