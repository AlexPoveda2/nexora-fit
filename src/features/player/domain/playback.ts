// Reproducción de un video (`GET /videos/{id}/playback`, endpoints §8). La API decide quién puede
// verlo y firma la URL (2 h); el front solo la reproduce y dibuja la marca de agua.

/** Una fuente del video: con Bunny, una sola lista HLS adaptativa; con R2 serían MP4. */
export type VideoSource = {
  /** MIME de la fuente: `application/x-mpegURL` (HLS) o `video/mp4`. */
  type: string;
  /** URL firmada: nunca va a la consola, a la analítica ni al almacenamiento del navegador. */
  url: string;
};

export type Playback = {
  videoId: string;
  title: string;
  sources: VideoSource[];
  posterUrl: string | null;
  /** Cuándo vence la firma (ISO, UTC). */
  expiresAt: string;
  /** Correo del alumno (o del admin) encima del video; `null` en la muestra gratis. */
  watermark: string | null;
};

const HLS_TYPES = new Set(["application/x-mpegurl", "application/vnd.apple.mpegurl"]);

/** La fuente es una lista HLS (por el tipo o, si no viene, por la extensión `.m3u8`). */
export function isHls(source: VideoSource): boolean {
  // Sin parámetros (`application/x-mpegURL; charset=utf-8`).
  const type = (source.type.split(";")[0] ?? "").trim().toLowerCase();
  if (HLS_TYPES.has(type)) return true;
  return /\.m3u8(\?|$)/i.test(source.url);
}
