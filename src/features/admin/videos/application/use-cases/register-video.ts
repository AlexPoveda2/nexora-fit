import { checkVideoId } from "../../domain/video-id";
import type { VideoDetail, VideoDraft } from "../../domain/video";
import type { VideosRepository } from "../ports";

/**
 * Registra un video en `draft`. El ID se normaliza y se revisa contra el deporte y la categoría
 * antes de llamar a la API (`InvalidVideoIdError`); título y descripción van sin espacios de más.
 */
export async function registerVideo(
  repo: VideosRepository,
  draft: VideoDraft,
): Promise<VideoDetail> {
  return repo.register({
    ...draft,
    id: checkVideoId(draft.id, draft.sport, draft.category),
    title: draft.title.trim(),
    description: draft.description.trim(),
  });
}
