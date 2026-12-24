"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table";

import {
  categoryLabel,
  formatDuration,
  replacementNote,
  VIDEO_LEVEL_LABEL,
  VIDEO_STATUS_BADGE,
  type Sport,
  type VideoPage,
  type VideoSummary,
} from "../domain/video";
import { pageCount, pageRange } from "../domain/video-filters";

import { videoPath } from "./paths";

type VideosTableProps = {
  page: VideoPage;
  sports: readonly Sport[] | undefined;
  /** Llega otra página o filtro: se sigue viendo esta, atenuada. */
  stale: boolean;
  onPageChange: (page: number) => void;
};

/**
 * Lista de la biblioteca (spec «Listas del panel»): tabla desde `md`; en celular, una tarjeta por
 * video con el ID y la insignia de estado arriba, y el resto en `text-sm` (UX.md). Toda la tarjeta
 * (o el título, en la tabla) lleva al detalle.
 */
export function VideosTable({ page, sports, stale, onPageChange }: VideosTableProps) {
  return (
    <div className="flex flex-col gap-4" aria-busy={stale}>
      <div className={cn("transition-opacity", stale && "opacity-60")}>
        <ul className="flex flex-col gap-3 md:hidden" aria-label="Videos">
          {page.items.map((video) => (
            <li key={video.id}>
              <VideoCard video={video} sports={sports} />
            </li>
          ))}
        </ul>

        <Table containerClassName="hidden rounded-lg border md:block">
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>Título</TableHead>
              <TableHead>Deporte · categoría</TableHead>
              <TableHead>Nivel</TableHead>
              <TableHead className="text-right">Duración</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.items.map((video) => (
              <TableRow key={video.id}>
                <TableCell className="font-mono whitespace-nowrap">{video.id}</TableCell>
                <TableCell className="max-w-xs truncate font-medium" title={video.title}>
                  <Link
                    href={videoPath(video.id)}
                    className="underline-offset-4 hover:underline focus-visible:underline"
                  >
                    {video.title}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {categoryLabel(sports, video.sport, video.category)}
                </TableCell>
                <TableCell className="text-muted-foreground">{levelText(video)}</TableCell>
                <TableCell className="text-muted-foreground text-right tabular-nums">
                  {durationText(video)}
                </TableCell>
                <TableCell>
                  <StatusCell video={video} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Pagination page={page} disabled={stale} onPageChange={onPageChange} />
    </div>
  );
}

function levelText(video: VideoSummary) {
  return video.suggestedLevel ? VIDEO_LEVEL_LABEL[video.suggestedLevel] : "—";
}

function durationText(video: VideoSummary) {
  return formatDuration(video.durationS) ?? "—";
}

function StatusCell({ video }: { video: VideoSummary }) {
  const badge = VIDEO_STATUS_BADGE[video.status];
  const note = replacementNote(video);
  return (
    <div className="flex flex-col items-start gap-1 md:items-start">
      <Badge variant={badge.variant}>{badge.label}</Badge>
      {note ? <span className="text-muted-foreground text-xs">{note}</span> : null}
    </div>
  );
}

function VideoCard({
  video,
  sports,
}: {
  video: VideoSummary;
  sports: readonly Sport[] | undefined;
}) {
  const details = [
    categoryLabel(sports, video.sport, video.category),
    video.suggestedLevel ? VIDEO_LEVEL_LABEL[video.suggestedLevel] : null,
    formatDuration(video.durationS),
  ].filter(Boolean);

  return (
    <Link
      href={videoPath(video.id)}
      className="border-border hover:bg-muted/50 flex flex-col gap-1 rounded-lg border p-4 transition-colors"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="font-mono text-sm">{video.id}</p>
        <StatusCell video={video} />
      </div>
      <p className="font-medium break-words">{video.title}</p>
      <p className="text-muted-foreground text-sm">{details.join(" · ")}</p>
    </Link>
  );
}

/**
 * Mientras llega otra página o filtro, los botones esperan: la página en pantalla es la anterior y
 * «Siguiente» llevaría a una que quizá no existe con el filtro nuevo.
 */
function Pagination({
  page,
  disabled,
  onPageChange,
}: {
  page: VideoPage;
  disabled: boolean;
  onPageChange: (page: number) => void;
}) {
  const range = pageRange(page.page, page.pageSize, page.items.length, page.total);
  const pages = pageCount(page.total, page.pageSize);

  return (
    <nav aria-label="Páginas" className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-muted-foreground text-sm" aria-live="polite">
        {range ? `${range.from}–${range.to} de ${range.total}` : null}
      </p>
      {pages > 1 ? (
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={disabled || page.page <= 1}
            onClick={() => onPageChange(page.page - 1)}
          >
            <ChevronLeft aria-hidden />
            Anterior
          </Button>
          <Button
            variant="outline"
            disabled={disabled || page.page >= pages}
            onClick={() => onPageChange(page.page + 1)}
          >
            Siguiente
            <ChevronRight aria-hidden />
          </Button>
        </div>
      ) : null}
    </nav>
  );
}
