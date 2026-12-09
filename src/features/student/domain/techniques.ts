// Biblioteca de técnicas de un plan (`GET /me/plans/{slug}/techniques`, endpoints §7): todos sus
// videos listos, agrupados por categoría del deporte y en su orden.

export type TechniqueVideo = {
  id: string;
  title: string;
  /** Miniatura firmada; `null` si Bunny aún no la tiene. */
  posterUrl: string | null;
  /** `null` mientras el back no la guarde (#177 del back). */
  durationS: number | null;
};

export type TechniqueCategory = { code: string; name: string; videos: TechniqueVideo[] };

/** `95` → `"1:35"`, `3725` → `"1:02:05"`; sin duración → `null` (no se muestra). */
export function durationLabel(seconds: number | null): string | null {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return null;
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = String(total % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
}

/** Sin videos en ninguna categoría: la página muestra el estado vacío. */
export function hasNoTechniques(categories: TechniqueCategory[]): boolean {
  return categories.every((category) => category.videos.length === 0);
}
