// Marca de agua con el correo encima del video (planeación §5.6 y §7.7): cambia de lugar cada 30 s
// para que no se pueda tapar con un recorte fijo al grabar la pantalla. Regla pura: la UI cuenta
// los intervalos (`tick`) y pide la posición.

export const WATERMARK_INTERVAL_MS = 30_000;

export type WatermarkPosition = {
  vertical: "top" | "middle" | "bottom";
  horizontal: "left" | "center" | "right";
};

// Cada salto cruza el video (de una esquina a la opuesta o al centro), así dos posiciones seguidas
// nunca quedan en la misma zona.
const POSITIONS: readonly WatermarkPosition[] = [
  { vertical: "top", horizontal: "left" },
  { vertical: "bottom", horizontal: "right" },
  { vertical: "top", horizontal: "right" },
  { vertical: "bottom", horizontal: "left" },
  { vertical: "middle", horizontal: "center" },
];

/** Dónde va la marca en el intervalo `tick` (0, 1, 2…). Da la vuelta después de la última. */
export function watermarkPosition(tick: number): WatermarkPosition {
  const index = ((Math.trunc(tick) % POSITIONS.length) + POSITIONS.length) % POSITIONS.length;
  return POSITIONS[index]!;
}
