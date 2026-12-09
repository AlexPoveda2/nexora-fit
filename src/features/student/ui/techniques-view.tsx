"use client";

import { ArrowLeft, Clapperboard, Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { VideoModal, type ModalVideo } from "@/features/player";
import { errorMessage } from "@/shared/lib/error-messages";
import { isSessionEnded } from "@/shared/lib/session-routes";
import { STUDENT_HOME_PATH } from "@/shared/lib/student-session";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";

import {
  durationLabel,
  hasNoTechniques,
  type TechniqueCategory,
  type TechniqueVideo,
} from "../domain/techniques";

import { isNoAccess, NoAccess } from "./no-access";
import { planPath } from "./plan-cards";
import { useMyPlan, usePlanTechniques } from "./use-my-plan";

// Rejilla de técnicas (VISUAL.md): 2 columnas en celular y `sm`, 3 desde `md`, 4 desde `lg`.
const GRID = "grid grid-cols-2 gap-x-3 gap-y-5 md:grid-cols-3 lg:grid-cols-4";
const POSTER_SIZES = "(min-width: 1024px) 270px, (min-width: 768px) 33vw, 50vw";

type Playing = { video: ModalVideo; category: string };

/**
 * /mis-planes/[plan]/tecnicas (planeación §6.3, TF-49): todos los videos del plan por categoría,
 * para repasar una técnica sin buscar el día. Cada poster abre el reproductor.
 */
export function TechniquesView({ slug }: { slug: string }) {
  const techniques = usePlanTechniques(slug);
  // El nombre del plan casi siempre ya está en caché (se llega desde el plan).
  const plan = useMyPlan(slug);

  // Sin acceso, volver al plan mostraría lo mismo: se vuelve a Mis planes.
  const noAccess = isNoAccess(techniques.error);
  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <Link
        href={noAccess ? STUDENT_HOME_PATH : planPath(slug)}
        className="text-muted-foreground hover:text-foreground -ml-1 inline-flex min-h-11 w-fit items-center gap-1 px-1 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {noAccess ? "Mis planes" : (plan.data?.name ?? "Tu plan")}
      </Link>
      {noAccess ? (
        <NoAccess slug={slug} />
      ) : (
        <>
          <h1 className="font-display text-display-2 tracking-[0.01em]">Técnicas</h1>
          {techniques.data ? (
            <Library categories={techniques.data} />
          ) : techniques.isFetching || techniques.isPending || isSessionEnded(techniques.error) ? (
            <LibrarySkeleton />
          ) : (
            <ErrorState
              message={errorMessage(techniques.error)}
              onRetry={() => void techniques.refetch()}
            />
          )}
        </>
      )}
    </div>
  );
}

function Library({ categories }: { categories: TechniqueCategory[] }) {
  const [playing, setPlaying] = useState<Playing | null>(null);

  if (hasNoTechniques(categories)) {
    return (
      <EmptyState
        icon={Clapperboard}
        title="Aún no hay técnicas"
        description="Cuando Sam suba los videos de tu plan, aparecen aquí."
      />
    );
  }

  return (
    <>
      {categories
        .filter((category) => category.videos.length > 0)
        .map((category) => {
          const headingId = `categoria-${category.code}`;
          return (
            <section
              key={category.code}
              aria-labelledby={headingId}
              className="flex flex-col gap-4"
            >
              <h2 id={headingId} className="text-xl font-semibold">
                {category.name}
              </h2>
              <ul className={GRID}>
                {category.videos.map((video) => (
                  <li key={video.id}>
                    <TechniqueCard
                      video={video}
                      onPlay={() => setPlaying({ video, category: category.name })}
                    />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      <VideoModal
        video={playing?.video ?? null}
        description={playing?.category}
        onClose={() => setPlaying(null)}
      />
    </>
  );
}

/** Poster 16:9 con título y duración (spec `TechniquesGrid`); toda la tarjeta es el botón. */
function TechniqueCard({ video, onPlay }: { video: TechniqueVideo; onPlay: () => void }) {
  // La URL que falló, no un booleano: un refetch trae otra firma y se vuelve a intentar.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const duration = durationLabel(video.durationS);
  const poster = video.posterUrl !== failedUrl ? video.posterUrl : null;
  return (
    <button
      type="button"
      onClick={onPlay}
      aria-label={`Ver video: ${video.title}${duration ? `, ${duration}` : ""}`}
      className="group focus-visible:ring-ring/50 flex w-full flex-col gap-2 rounded-lg text-left outline-none focus-visible:ring-3"
    >
      <span className="bg-muted relative block aspect-video w-full overflow-hidden rounded-lg border">
        {poster ? (
          // Miniatura firmada de Bunny: sin optimizar (la firma cambia en cada respuesta y su
          // dominio no está en images.remotePatterns).
          <Image
            src={poster}
            alt=""
            fill
            unoptimized
            sizes={POSTER_SIZES}
            className="object-cover"
            onError={() => setFailedUrl(poster)}
          />
        ) : null}
        <span className="bg-negro/60 text-blanco group-hover:bg-negro/80 absolute inset-0 m-auto flex size-11 items-center justify-center rounded-full transition-colors">
          <Play className="size-5 fill-current" aria-hidden />
        </span>
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="line-clamp-2 text-sm font-medium break-words">{video.title}</span>
        {duration && <span className="text-muted-foreground text-xs tabular-nums">{duration}</span>}
      </span>
    </button>
  );
}

function LibrarySkeleton() {
  return (
    <div className={GRID} role="status" aria-busy aria-label="Cargando las técnicas">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="flex flex-col gap-2">
          <Skeleton className="aspect-video w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      ))}
    </div>
  );
}
