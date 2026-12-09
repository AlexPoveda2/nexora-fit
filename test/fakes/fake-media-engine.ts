import type { MediaAttachment, MediaEngine } from "@/features/player/application/ports";
import type { VideoSource } from "@/features/player/domain/playback";
import type { AppError } from "@/shared/domain/errors";

type Attachment = {
  video: HTMLVideoElement;
  sources: VideoSource[];
  detached: boolean;
  /** Simula un error de reproducción (p. ej. la firma venció). */
  fail: (error: AppError) => void;
};

/** Motor de video en memoria: no reproduce nada, guarda qué se conectó y deja simular errores. */
export class FakeMediaEngine implements MediaEngine {
  readonly attachments: Attachment[] = [];

  attach(
    video: HTMLVideoElement,
    sources: VideoSource[],
    onError: (error: AppError) => void,
  ): MediaAttachment {
    const attachment: Attachment = { video, sources, detached: false, fail: onError };
    this.attachments.push(attachment);
    return {
      detach: () => {
        attachment.detached = true;
      },
    };
  }

  /** Los que siguen conectados. */
  get active() {
    return this.attachments.filter((attachment) => !attachment.detached);
  }
}
