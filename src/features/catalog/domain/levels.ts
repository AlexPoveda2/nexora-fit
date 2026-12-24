import type { LevelName } from "./catalog";

// Nombres fijos de los niveles («Voz y textos» de UX.md del design system): la UI nunca muestra el
// valor crudo de la API.
const LEVEL_LABELS: Record<LevelName, string> = {
  basic: "Básico",
  intermediate: "Intermedio",
};

/** "Básico" o "Intermedio": el título de cada tarjeta de nivel en /planes/[deporte]. */
export function levelLabel(level: LevelName): string {
  return LEVEL_LABELS[level];
}

/**
 * "Básico o Intermedio" para la insignia de la tarjeta de un deporte (planeación §3.5): se compra
 * uno de los dos (politicas.md `NIV-1`).
 */
export function formatLevels(levels: readonly LevelName[]): string {
  return levels.map(levelLabel).join(" o ");
}
