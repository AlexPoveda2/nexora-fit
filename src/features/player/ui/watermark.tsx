"use client";

import { useEffect, useState } from "react";

import { cn } from "@/shared/lib/utils";

import {
  WATERMARK_INTERVAL_MS,
  watermarkPosition,
  type WatermarkPosition,
} from "../domain/watermark";

const VERTICAL: Record<WatermarkPosition["vertical"], string> = {
  top: "items-start",
  middle: "items-center",
  bottom: "items-end",
};
const HORIZONTAL: Record<WatermarkPosition["horizontal"], string> = {
  left: "justify-start",
  center: "justify-center",
  right: "justify-end",
};

/**
 * El correo de quien mira, semitransparente encima del video (spec `Watermark`). Salta de lugar
 * cada 30 s, sin animación (también con `prefers-reduced-motion`). No se lee en voz alta ni se
 * puede seleccionar, y deja pasar los toques a los controles del video.
 */
export function Watermark({ text }: { text: string }) {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setTick((value) => value + 1), WATERMARK_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, []);

  const position = watermarkPosition(tick);
  return (
    <div
      aria-hidden
      data-position={`${position.vertical}-${position.horizontal}`}
      className={cn(
        "pointer-events-none absolute inset-0 flex p-3 select-none md:p-4",
        VERTICAL[position.vertical],
        HORIZONTAL[position.horizontal],
      )}
    >
      <span className="text-blanco/30 max-w-full font-mono text-xs break-all md:text-sm">
        {text}
      </span>
    </div>
  );
}
