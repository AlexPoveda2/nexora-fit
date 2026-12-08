// Biblioteca de videos del panel (endpoints §10.4, planeación §7.4). Un video se registra en
// `draft`; al subirlo pasa a `processing` y Bunny lo deja `ready` (o `failed`).

export const VIDEO_STATUSES = ["draft", "processing", "ready", "failed"] as const;
export type VideoStatus = (typeof VIDEO_STATUSES)[number];

/** La subida en curso de una versión nueva, aparte del estado del video vigente. */
export type UploadStatus = "uploading" | "processing" | "failed";

/** Nivel sugerido: solo los de los planes estándar. */
export type VideoLevel = "basic" | "intermediate";

export type VideoSummary = {
  id: string;
  title: string;
  sport: string;
  category: string;
  suggestedLevel: VideoLevel | null;
  status: VideoStatus;
  uploadStatus: UploadStatus | null;
  durationS: number | null;
};

export type VideoPage = {
  items: VideoSummary[];
  total: number;
  page: number;
  pageSize: number;
};

export type Category = { id: string; code: string; name: string; position: number };

/** Un deporte con sus categorías de video, en el orden de `position`. */
export type Sport = { code: string; name: string; categories: Category[] };

type BadgeVariant = "neutral" | "success" | "warning" | "danger";

/** Texto e insignia de cada estado: el estado nunca depende solo del color (UX.md). */
export const VIDEO_STATUS_BADGE: Record<VideoStatus, { label: string; variant: BadgeVariant }> = {
  draft: { label: "Sin subir", variant: "neutral" },
  processing: { label: "Procesando", variant: "warning" },
  ready: { label: "Listo", variant: "success" },
  failed: { label: "Falló", variant: "danger" },
};

export const VIDEO_LEVEL_LABEL: Record<VideoLevel, string> = {
  basic: "Básico",
  intermediate: "Intermedio",
};

/**
 * Aviso de una versión nueva que se sube o procesa sobre un video que ya se ve (reemplazo). Sin
 * versión vigente no hace falta: el estado del video ya lo dice.
 */
export function replacementNote(video: Pick<VideoSummary, "status" | "uploadStatus">) {
  if (video.status !== "ready" || video.uploadStatus === null) return null;
  if (video.uploadStatus === "failed") return "La versión nueva falló";
  return "Versión nueva en proceso";
}

/** `95` → `"1:35"`; sin duración (aún no procesado) → `null`. */
export function formatDuration(seconds: number | null): string | null {
  if (seconds === null) return null;
  const minutes = Math.floor(seconds / 60);
  const rest = String(seconds % 60).padStart(2, "0");
  return `${minutes}:${rest}`;
}

/** `"BOX", "GOL"` → `"Boxeo · Golpes"`, con los nombres de `GET /admin/sports` si ya llegaron. */
export function categoryLabel(sports: readonly Sport[] | undefined, sport: string, code: string) {
  const found = sports?.find((s) => s.code === sport);
  const category = found?.categories.find((c) => c.code === code);
  return `${found?.name ?? sport} · ${category?.name ?? code}`;
}

export const VIDEO_TITLE_MAX = 120;
export const VIDEO_DESCRIPTION_MAX = 2000;

/** Un plan que usa el video: mientras haya alguno, no se puede borrar. */
export type PlanRef = { id: string; slug: string; name: string; isCustom: boolean };

export type VideoDetail = VideoSummary & {
  description: string;
  version: number;
  sizeMb: number | null;
  usedIn: PlanRef[];
};

/** Lo que se manda para registrar un video (queda en `draft` hasta subir el archivo). */
export type VideoDraft = {
  id: string;
  title: string;
  description: string;
  sport: string;
  category: string;
  suggestedLevel: VideoLevel | null;
};

/** Cambios de un video ya registrado: solo lo que viene. El ID y el deporte no cambian. */
export type VideoChanges = Partial<
  Pick<VideoDraft, "title" | "description" | "category" | "suggestedLevel">
>;
