import { VideoPlayer } from "@/features/player";

import type { FreeSample } from "../domain/public-plan";

// Video de muestra gratis (planeación §4.5) con el reproductor de verdad (TF-45): cualquiera lo
// puede ver sin sesión y sin marca de agua (la API manda `watermark: null`). La firma se pide
// recién al pulsar ▶, en el navegador: la página sigue siendo estática (ISR).
export function FreeSampleVideo({ sample }: { sample: FreeSample }) {
  return (
    <section aria-labelledby="muestra-titulo">
      <h2 id="muestra-titulo" className="font-display text-display-2 tracking-[0.01em]">
        Video de muestra gratis
      </h2>
      <figure className="mt-8">
        <VideoPlayer videoId={sample.videoId} title={sample.title} posterUrl={sample.posterUrl} />
        <figcaption className="mt-3 font-semibold">{sample.title}</figcaption>
      </figure>
    </section>
  );
}
