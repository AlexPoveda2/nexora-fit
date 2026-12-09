"use client";

import { FileQuestion, LoaderCircle, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type MouseEvent } from "react";
import { toast } from "sonner";

import { VideoPlayer } from "@/features/player";
import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/shared/ui/alert-dialog";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { FieldError } from "@/shared/ui/field-error";
import { Separator } from "@/shared/ui/separator";
import { Skeleton } from "@/shared/ui/skeleton";

import {
  categoryLabel,
  formatDuration,
  replacementNote,
  VIDEO_LEVEL_LABEL,
  VIDEO_STATUS_BADGE,
  type Sport,
  type VideoChanges,
  type VideoDetail,
} from "../domain/video";

import { BackLink } from "./back-link";
import { VIDEOS_PATH } from "./paths";
import { useDeleteVideo, useUpdateVideo, useVideo } from "./use-video-mutations";
import { useSports } from "./use-videos";
import { VideoForm } from "./video-form";
import { VideoUploadPanel } from "./video-upload-panel";

/**
 * /admin/videos/[id] (TF-33): estado, datos, planes donde se usa, subir el archivo (TF-34), editar
 * y borrar.
 */
export function VideoDetailView({ id }: { id: string }) {
  const video = useVideo(id);
  const sports = useSports();

  return (
    <div className="flex flex-col gap-4 px-4 py-6 lg:px-8 lg:py-10">
      <BackLink href={VIDEOS_PATH}>Videos</BackLink>
      {video.isPending || sports.isPending ? (
        <DetailSkeleton />
      ) : video.isError ? (
        video.error instanceof AppError && video.error.code === "NOT_FOUND" ? (
          <EmptyState
            icon={FileQuestion}
            title="Este video no existe"
            description="Puede que lo hayan borrado."
            action={
              <Button asChild variant="outline">
                <Link href={VIDEOS_PATH}>Ver la biblioteca</Link>
              </Button>
            }
          />
        ) : (
          <ErrorState message={errorMessage(video.error)} onRetry={() => void video.refetch()} />
        )
      ) : sports.isError ? (
        <ErrorState message={errorMessage(sports.error)} onRetry={() => void sports.refetch()} />
      ) : (
        <VideoDetailContent video={video.data} sports={sports.data} />
      )}
    </div>
  );
}

function VideoDetailContent({ video, sports }: { video: VideoDetail; sports: Sport[] }) {
  const update = useUpdateVideo(video.id);
  const badge = VIDEO_STATUS_BADGE[video.status];
  const note = replacementNote(video);

  async function handleSave(changes: VideoChanges) {
    if (Object.keys(changes).length > 0) await update.mutateAsync(changes);
    toast.success("Cambios guardados");
  }

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-mono text-sm">{video.id}</p>
          <Badge variant={badge.variant}>{badge.label}</Badge>
          {note ? <span className="text-muted-foreground text-xs">{note}</span> : null}
        </div>
        <h1 className="font-display text-display-2 tracking-[0.01em] break-words">{video.title}</h1>
      </header>

      {video.status === "ready" ? (
        // Lo mismo que ve el alumno, con el correo del admin como marca de agua (endpoints §8).
        <section aria-labelledby="video-vista-previa" className="flex flex-col gap-3">
          <h2 id="video-vista-previa" className="text-xl font-medium">
            Vista previa
          </h2>
          <VideoPlayer videoId={video.id} title={video.title} />
        </section>
      ) : null}

      <dl className="grid grid-cols-1 gap-x-8 gap-y-3 text-sm md:grid-cols-2">
        <Item term="Deporte · categoría">{categoryLabel(sports, video.sport, video.category)}</Item>
        <Item term="Nivel sugerido">
          {video.suggestedLevel ? VIDEO_LEVEL_LABEL[video.suggestedLevel] : "Sin nivel"}
        </Item>
        <Item term="Duración">{formatDuration(video.durationS) ?? "Cuando se procese"}</Item>
        <Item term="Versión">
          {video.sizeMb === null
            ? `${video.version}`
            : `${video.version} · ${video.sizeMb.toLocaleString("es-CO")} MB`}
        </Item>
      </dl>

      <section aria-labelledby="video-planes" className="flex flex-col gap-3">
        <h2 id="video-planes" className="text-xl font-medium">
          Dónde se usa
        </h2>
        {video.usedIn.length === 0 ? (
          <p className="text-muted-foreground text-sm">Ningún plan lo usa todavía.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {video.usedIn.map((plan) => (
              <li key={plan.id} className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{plan.name}</span>
                {plan.isCustom ? <Badge variant="outline">Personalizado</Badge> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <Separator />

      <VideoUploadPanel video={video} />

      <Separator />

      <section aria-labelledby="video-editar" className="flex flex-col gap-4">
        <h2 id="video-editar" className="text-xl font-medium">
          Editar
        </h2>
        <VideoForm
          // Al guardar llega el video actualizado: el formulario arranca de nuevo con él.
          key={`${video.title}|${video.description}|${video.category}|${video.suggestedLevel}`}
          mode="edit"
          video={video}
          sports={sports}
          submitLabel="Guardar cambios"
          busyLabel="Guardando…"
          onSubmit={handleSave}
        />
      </section>

      <Separator />

      <DeleteVideo video={video} />
    </div>
  );
}

function Item({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

/**
 * Borrar es irreversible: se confirma con `AlertDialog`. Si algún plan lo usa, la API lo impide
 * (`VIDEO_IN_USE`); el botón ya lo dice antes de intentarlo.
 */
function DeleteVideo({ video }: { video: VideoDetail }) {
  const router = useRouter();
  const remove = useDeleteVideo(video.id);
  const [open, setOpen] = useState(false);
  const inUse = video.usedIn.length > 0;

  function handleConfirm(event: MouseEvent) {
    // El diálogo sigue abierto mientras la API responde; se cierra solo si salió bien.
    event.preventDefault();
    remove.mutate(undefined, {
      onSuccess: () => {
        setOpen(false);
        toast.success(`Video ${video.id} borrado`);
        router.replace(VIDEOS_PATH);
      },
    });
  }

  function handleOpenChange(next: boolean) {
    if (remove.isPending) return;
    setOpen(next);
    if (!next) remove.reset();
  }

  return (
    <section aria-labelledby="video-borrar" className="flex flex-col items-start gap-3">
      <h2 id="video-borrar" className="text-xl font-medium">
        Borrar video
      </h2>
      <p id="video-borrar-ayuda" className="text-muted-foreground text-sm">
        {inUse
          ? "Se usa en uno o más planes: quítalo de ahí antes de borrarlo."
          : "Se borra de la biblioteca y del servicio de video. No se puede deshacer."}
      </p>
      <AlertDialog open={open} onOpenChange={handleOpenChange}>
        <AlertDialogTrigger asChild>
          <Button variant="outline" disabled={inUse} aria-describedby="video-borrar-ayuda">
            <Trash2 aria-hidden />
            Borrar video
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Borrar {video.id}?</AlertDialogTitle>
            <AlertDialogDescription>
              «{video.title}» se borra de la biblioteca y del servicio de video. No se puede
              deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <FieldError id="video-borrar-error">
            {remove.isError ? errorMessage(remove.error) : null}
          </FieldError>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={remove.isPending}
              onClick={handleConfirm}
            >
              {remove.isPending ? (
                <>
                  <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
                  Borrando…
                </>
              ) : (
                "Borrar video"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function DetailSkeleton() {
  return (
    <div className="flex max-w-3xl flex-col gap-4" aria-busy aria-label="Cargando el video">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-12 w-3/4" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
