// Rutas de la biblioteca de videos en el panel (planeación front §2.3).
export const VIDEOS_PATH = "/admin/videos";
export const NEW_VIDEO_PATH = "/admin/videos/nuevo";
export const CATEGORIES_PATH = "/admin/videos/categorias";
export const videoPath = (id: string) => `${VIDEOS_PATH}/${encodeURIComponent(id)}`;
