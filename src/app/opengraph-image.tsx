import { ImageResponse } from "next/og";

import { SITE_IMAGE_ALT, SITE_IMAGE_SIZE } from "./site-image";

// Imagen por defecto al compartir un link (Open Graph, TF-63): la usan las páginas sin foto
// propia (la de cada deporte trae la suya de la API). Se genera en el build. Provisional hasta
// que haya una pieza de marca: fondo negro, el nombre y una franja roja (colores del design
// system; ImageResponse no lee las variables CSS).
// Al cambiarla, subir `?v=` en (public)/page-metadata.ts.
export const alt = SITE_IMAGE_ALT;
export const size = SITE_IMAGE_SIZE;
export const contentType = "image/png";

const NEGRO = "#0b0b0b";
const BLANCO = "#ffffff";
const ROJO = "#e10600";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "0 96px",
        background: NEGRO,
        color: BLANCO,
      }}
    >
      <div style={{ width: 120, height: 12, background: ROJO, marginBottom: 40 }} />
      <div style={{ fontSize: 128, fontWeight: 700, letterSpacing: -2, lineHeight: 1 }}>
        NEXORA FIT
      </div>
      <div style={{ fontSize: 44, marginTop: 32, opacity: 0.85 }}>
        Boxeo · Calistenia · Running · Gimnasio
      </div>
    </div>,
    size,
  );
}
