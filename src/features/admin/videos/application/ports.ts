import type { CategoryChanges, NewCategory } from "../domain/category";
import type { UploadProgress, UploadTicket } from "../domain/upload";
import type {
  Category,
  Sport,
  VideoChanges,
  VideoDetail,
  VideoDraft,
  VideoPage,
} from "../domain/video";
import type { VideoFilters } from "../domain/video-filters";

export interface VideosRepository {
  /**
   * Una página de la biblioteca (`GET /admin/videos`), por ID; `q` busca en el ID y el título.
   * Una categoría sin deporte la rechaza la API (`INVALID_VIDEO`): `VideoFilters` no la permite.
   */
  list(filters: VideoFilters, pageSize: number): Promise<VideoPage>;
  /** Deportes con sus categorías de video (`GET /admin/sports`), para los filtros y el registro. */
  sports(): Promise<Sport[]>;
  /**
   * El siguiente ID libre de la categoría (`GET /admin/videos/next-id`): `BOX-GOL-003`. Falla con
   * `NOT_FOUND` si la categoría no existe e `INVALID_VIDEO_ID` si ya tiene 999 videos.
   */
  nextId(sport: string, category: string): Promise<string>;
  /**
   * Registra el video en `draft` (`POST /admin/videos`). Falla con `VIDEO_ID_TAKEN` (409),
   * `INVALID_VIDEO_ID` (el ID no es de ese deporte y categoría) o `INVALID_VIDEO` (422).
   */
  register(draft: VideoDraft): Promise<VideoDetail>;
  /** Detalle con los planes que lo usan (`GET /admin/videos/{id}`). `NOT_FOUND` si no existe. */
  get(id: string): Promise<VideoDetail>;
  /** Cambia solo lo que viene (`PATCH /admin/videos/{id}`); `suggestedLevel: null` lo quita. */
  update(id: string, changes: VideoChanges): Promise<VideoDetail>;
  /**
   * Instrucciones firmadas para subir el archivo directo al proveedor
   * (`POST /admin/videos/{id}/upload`). Cada llamada crea una subida nueva en Bunny y descarta la
   * pendiente. `VIDEO_PROVIDER_UNAVAILABLE` (503) sin credenciales de Bunny (lo normal en local),
   * `UPLOAD_CONFLICT` (409) si otra subida del mismo video empezó a la vez.
   */
  startUpload(id: string): Promise<UploadTicket>;
  /**
   * Avisa que el archivo terminó de subir (`upload/complete`): el video pasa a procesarse. Si
   * `uploadId` ya no es la subida pendiente (otra pestaña la reemplazó) no cambia nada.
   */
  completeUpload(id: string, uploadId: string): Promise<VideoDetail>;
  /** Borra el video (`DELETE`). `VIDEO_IN_USE` (409) si algún plan lo usa. */
  remove(id: string): Promise<void>;
  /**
   * Nueva categoría (`POST /admin/sports/{sport}/categories`). `CATEGORY_EXISTS` (409) si el código
   * ya está en ese deporte, `INVALID_CATEGORY` (422).
   */
  createCategory(sport: string, category: NewCategory): Promise<Category>;
  /** Nombre y orden (`PATCH /admin/categories/{id}`); el código no cambia. */
  updateCategory(id: string, changes: CategoryChanges): Promise<Category>;
}

/** Sube el archivo al proveedor con las instrucciones de `startUpload` (planeación front §3.6). */
export interface VideoUploader {
  /**
   * Resuelve cuando el último byte llegó al proveedor. Llamarla otra vez con el mismo archivo y las
   * mismas instrucciones **reanuda** desde donde quedó. Falla con `UPLOAD_FAILED` (con el status
   * del proveedor, o 0 si se cortó la conexión) y con `UPLOAD_ABORTED` si se canceló con `signal`.
   */
  upload(
    file: File,
    ticket: UploadTicket,
    onProgress: (progress: UploadProgress) => void,
    signal?: AbortSignal,
  ): Promise<void>;
}
