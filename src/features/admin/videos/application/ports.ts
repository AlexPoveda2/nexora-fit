import type { Sport, VideoPage } from "../domain/video";
import type { VideoFilters } from "../domain/video-filters";

export interface VideosRepository {
  /**
   * Una página de la biblioteca (`GET /admin/videos`), por ID; `q` busca en el ID y el título.
   * Una categoría sin deporte la rechaza la API (`INVALID_VIDEO`): `VideoFilters` no la permite.
   */
  list(filters: VideoFilters, pageSize: number): Promise<VideoPage>;
  /** Deportes con sus categorías de video (`GET /admin/sports`), para los filtros y el registro. */
  sports(): Promise<Sport[]>;
}
