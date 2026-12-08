"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { errorMessage } from "@/shared/lib/error-messages";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";

import type { VideoDraft } from "../domain/video";

import { BackLink } from "./back-link";
import { videoPath, VIDEOS_PATH } from "./paths";
import { useRegisterVideo } from "./use-video-mutations";
import { useSports } from "./use-videos";
import { VideoForm } from "./video-form";

/** /admin/videos/nuevo (TF-33): registrar un video. Queda en «Sin subir» hasta subir el archivo. */
export function NewVideoView() {
  const router = useRouter();
  const sports = useSports();
  const register = useRegisterVideo();

  async function handleSubmit(draft: VideoDraft) {
    const video = await register.mutateAsync(draft);
    toast.success("Video registrado. Ahora sube el archivo.");
    router.push(videoPath(video.id));
  }

  return (
    <div className="flex flex-col gap-4 px-4 py-6 lg:px-8 lg:py-10">
      <BackLink href={VIDEOS_PATH}>Videos</BackLink>
      <h1 className="font-display text-display-2 tracking-[0.01em]">Registrar video</h1>
      {sports.isPending ? (
        <div className="flex max-w-xl flex-col gap-5" aria-busy aria-label="Cargando">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-16 w-full" />
          ))}
        </div>
      ) : sports.isError ? (
        <ErrorState message={errorMessage(sports.error)} onRetry={() => void sports.refetch()} />
      ) : (
        <VideoForm
          mode="register"
          sports={sports.data}
          submitLabel="Registrar video"
          busyLabel="Registrando…"
          onSubmit={handleSubmit}
        />
      )}
    </div>
  );
}
