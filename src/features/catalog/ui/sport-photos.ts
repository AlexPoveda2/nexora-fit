import type { StaticImageData } from "next/image";

import gimnasioImage from "@/shared/ui/images/hero-provisional.jpg";
import boxeoImage from "@/shared/ui/images/sobre-sam-boxeo-provisional.jpg";
import calisteniaImage from "@/shared/ui/images/sobre-sam-calistenia-provisional.jpg";
import runningImage from "@/shared/ui/images/sobre-sam-running-provisional.jpg";

// Foto de respaldo de cada deporte mientras Sam no suba la suya (`imageUrl` en null). Son las
// fotos provisionales de la landing (Unsplash, licencia libre, planeación front §8); «Los
// deportes no se representan con íconos: se usan fotos» (VISUAL.md del design system).
const PHOTOS: Record<string, StaticImageData> = {
  BOX: boxeoImage,
  CAL: calisteniaImage,
  RUN: runningImage,
  GYM: gimnasioImage,
};

/** Foto provisional por código de deporte, o `null` si el deporte no tiene una. */
export function sportPhoto(sport: string): StaticImageData | null {
  return PHOTOS[sport] ?? null;
}
