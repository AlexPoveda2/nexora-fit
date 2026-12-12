import { CirclePlay, ClipboardList, Lock } from "lucide-react";

import { VideoPlayer } from "@/features/player";
import { Badge } from "@/shared/ui/badge";
import { Card } from "@/shared/ui/card";
import { Container } from "@/shared/ui/container";

import { videoCount, videosLabel } from "../domain/landing";
import type { PublicPlan, SampleBlock } from "../domain/public-plan";
import { blockTitle } from "../domain/sample-day";
import { Eyebrow } from "./eyebrow";

// Contenido (landing): sección oscura que muestra qué se compra, con datos reales de
// /plans/{slug}: el video de muestra gratis del primer plan que lo tenga (se reproduce sin sesión,
// igual que en /planes/[deporte]), cuántos videos de técnica hay por deporte y sus categorías, y el
// día de muestra con su primer bloque. Del día solo llega ese bloque y cuántos más hay
// (`hiddenBlocks`): el resto nunca llega al navegador («Contenido bloqueado» de UX.md).
// Si la API no entregó nada de eso, la sección no se muestra.
export function TrainingContent({ plans }: { plans: PublicPlan[] }) {
  const sample = plans.find((plan) => plan.freeSample)?.freeSample ?? null;
  const dayPlan = plans.find((plan) => plan.sampleDay);
  const withVideos = plans.filter((plan) => videoCount(plan) > 0);
  const totalVideos = withVideos.reduce((total, plan) => total + videoCount(plan), 0);
  if (!sample && !dayPlan?.sampleDay && totalVideos === 0) return null;

  return (
    <section
      aria-labelledby="contenido-titulo"
      id="contenido"
      className="dark bg-background text-foreground py-16 md:py-24"
    >
      <Container className="flex flex-col gap-16">
        <div>
          <Eyebrow className="mb-3">Contenido</Eyebrow>
          <h2 id="contenido-titulo" className="font-display text-display-2 tracking-[0.01em]">
            Todo lo que necesitas para entrenar
          </h2>
        </div>

        {(sample || totalVideos > 0) && (
          <div className="grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-center lg:gap-12">
            {sample && (
              <figure className="flex flex-col gap-3">
                {/* Marco desplazado detrás del video, como en las fotos de Sam: decorativo. */}
                <div className="relative">
                  <div
                    aria-hidden
                    className="border-border absolute inset-0 translate-x-3 translate-y-3 rounded-lg border-2"
                  />
                  <VideoPlayer
                    videoId={sample.videoId}
                    title={sample.title}
                    posterUrl={sample.posterUrl}
                    className="relative"
                  />
                </div>
                <figcaption className="mt-3">
                  <span className="font-semibold">Así se ve una clase técnica:</span>{" "}
                  <span className="text-muted-foreground">
                    {sample.title}. Gratis, sin registrarte.
                  </span>
                </figcaption>
              </figure>
            )}

            {totalVideos > 0 && (
              <div>
                <h3 className="font-display text-display-3 flex items-center gap-3 tracking-[0.01em]">
                  <CirclePlay aria-hidden className="size-7 shrink-0" />
                  {videosLabel(totalVideos)}
                </h3>
                <p className="text-muted-foreground mt-3">
                  Cada movimiento explicado paso a paso, para que lo hagas bien desde el primer día.
                </p>
                <ul className="mt-6 flex flex-col divide-y">
                  {withVideos.map((plan) => (
                    <li key={plan.slug} className="flex flex-col gap-2 py-4 first:pt-0">
                      <p className="flex items-baseline justify-between gap-4">
                        <span className="font-semibold">{plan.name}</span>
                        <span className="text-muted-foreground text-sm tabular-nums">
                          {videoCount(plan) === 1 ? "1 video" : `${videoCount(plan)} videos`}
                        </span>
                      </p>
                      <ul
                        className="flex flex-wrap gap-2"
                        aria-label={`Categorías de ${plan.name}`}
                      >
                        {plan.syllabus
                          .filter((group) => group.videos.length > 0)
                          .map((group) => (
                            <li key={group.category.code}>
                              <Badge variant="outline">{group.category.name}</Badge>
                            </li>
                          ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {dayPlan?.sampleDay && (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-12">
            <div>
              <h3 className="font-display text-display-3 flex items-center gap-3 tracking-[0.01em]">
                <ClipboardList aria-hidden className="size-7 shrink-0" />
                Rutinas escritas día a día
              </h3>
              <p className="text-muted-foreground mt-3">
                Abres el día y sabes qué toca y cuánto dura: calentamiento, trabajo y vuelta a la
                calma, con los videos de técnica a mano.
              </p>
            </div>
            <Card className="gap-5 px-4 text-base md:px-6">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h4 className="font-display text-display-3 tracking-[0.01em]">
                  {dayPlan.sampleDay.title}
                </h4>
                <p className="text-muted-foreground text-sm">
                  {dayPlan.name} ·{" "}
                  <span className="tabular-nums">{dayPlan.sampleDay.durationMin} min</span>
                </p>
              </div>
              {dayPlan.sampleDay.blocks.map((block, index) => (
                <SampleBlockRows key={index} block={block} />
              ))}
              {dayPlan.sampleDay.hiddenBlocks > 0 && (
                <p className="text-muted-foreground flex items-center gap-2 border-t pt-4 text-sm">
                  <Lock aria-hidden className="size-4 shrink-0" />
                  {dayPlan.sampleDay.hiddenBlocks === 1
                    ? "1 bloque más en el plan completo"
                    : `${dayPlan.sampleDay.hiddenBlocks} bloques más en el plan completo`}
                </p>
              )}
            </Card>
          </div>
        )}
      </Container>
    </section>
  );
}

function SampleBlockRows({ block }: { block: SampleBlock }) {
  return (
    <div>
      <p className="font-semibold">{blockTitle(block)}</p>
      {block.exercises.length > 0 && (
        <ul className="mt-2 flex flex-col divide-y">
          {block.exercises.map((exercise, index) => (
            <li
              key={`${index}-${exercise.name}`}
              className="flex items-baseline justify-between gap-4 py-2"
            >
              <span>{exercise.name}</span>
              {exercise.repsOrTime && (
                <span className="text-muted-foreground shrink-0 text-sm">
                  {exercise.repsOrTime}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
