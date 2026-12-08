"use client";

import { Clapperboard, SearchX } from "lucide-react";

import { errorMessage } from "@/shared/lib/error-messages";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";

import { hasAnyFilter, NO_VIDEO_FILTERS, type VideoFilters } from "../domain/video-filters";

import { useVideoFilters } from "./use-video-filters";
import { useSports, useVideos } from "./use-videos";
import { VideoFiltersBar } from "./video-filters-bar";
import { VideosTable } from "./videos-table";

/** /admin/videos (TF-32): la biblioteca con búsqueda, filtros y páginas. */
export function VideosLibrary() {
  const [filters, setFilters] = useVideoFilters();
  const sports = useSports();
  const videos = useVideos(filters);

  return (
    <div className="flex flex-col gap-6 px-4 py-6 lg:px-8 lg:py-10">
      {/* En celular, el título ya está en la barra superior de AdminShell. */}
      <h1 className="font-display text-display-2 tracking-[0.01em] max-lg:sr-only">Videos</h1>
      <VideoFiltersBar filters={filters} sports={sports.data} onChange={setFilters} />
      {sports.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="text-danger">No pudimos cargar los deportes para los filtros.</span>
          <Button variant="link" className="h-11 px-0" onClick={() => void sports.refetch()}>
            Reintentar
          </Button>
        </div>
      ) : null}
      <section aria-label="Resultados">
        <Results
          query={videos}
          filters={filters}
          sports={sports.data}
          onFiltersChange={setFilters}
        />
      </section>
    </div>
  );
}

type ResultsProps = {
  query: ReturnType<typeof useVideos>;
  filters: VideoFilters;
  sports: Parameters<typeof VideosTable>[0]["sports"];
  onFiltersChange: (filters: VideoFilters) => void;
};

function Results({ query, filters, sports, onFiltersChange }: ResultsProps) {
  const { data, isPending, isError, error, refetch, isPlaceholderData } = query;

  if (isPending) return <ResultsSkeleton />;
  if (isError) return <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />;

  if (data.items.length === 0) {
    if (data.total > 0) {
      // La página de la URL ya no existe (p. ej. se borraron videos).
      return (
        <EmptyState
          icon={SearchX}
          title="Esta página ya no tiene videos"
          action={
            <Button variant="outline" onClick={() => onFiltersChange({ ...filters, page: 1 })}>
              Ir a la primera página
            </Button>
          }
        />
      );
    }
    if (hasAnyFilter(filters)) {
      return (
        <EmptyState
          icon={SearchX}
          title="Ningún video coincide"
          description="Prueba con otra búsqueda o quita los filtros."
          action={
            <Button variant="outline" onClick={() => onFiltersChange(NO_VIDEO_FILTERS)}>
              Ver todos los videos
            </Button>
          }
        />
      );
    }
    return (
      <EmptyState
        icon={Clapperboard}
        title="Todavía no hay videos"
        description="Los videos que registres aparecerán aquí."
      />
    );
  }

  return (
    <VideosTable
      page={data}
      sports={sports}
      stale={isPlaceholderData}
      onPageChange={(page) => {
        onFiltersChange({ ...filters, page });
        window.scrollTo({ top: 0 });
      }}
    />
  );
}

function ResultsSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy aria-label="Cargando videos">
      {Array.from({ length: 5 }, (_, index) => (
        <Skeleton key={index} className="h-24 w-full md:h-12" />
      ))}
    </div>
  );
}
