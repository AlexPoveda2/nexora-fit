import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";
import { AppError } from "@/shared/domain/errors";

import { createCategory, type CreateCategoryInput } from "../application/use-cases/create-category";
import { registerVideo } from "../application/use-cases/register-video";
import type { CategoryChanges } from "../domain/category";
import type { VideoChanges, VideoDetail, VideoDraft } from "../domain/video";

export const videoKey = (id: string) => ["admin", "video", id] as const;
const LISTS = ["admin", "videos"] as const;
const SPORTS = ["admin", "sports"] as const;

/** Cada cuánto se revisa un video que Bunny está procesando (pasa a listo con su webhook). */
export const PROCESSING_POLL_MS = 15_000;

/**
 * Detalle de un video con los planes que lo usan. Mientras se procesa, se pide cada 15 s para
 * mostrar «Listo» (o «Falló») sin recargar.
 */
export function useVideo(id: string) {
  const { videos } = useContainer();
  return useQuery({
    queryKey: videoKey(id),
    queryFn: () => videos.get(id),
    staleTime: 30_000,
    refetchInterval: (query) => {
      const video = query.state.data;
      const processing = video?.status === "processing" || video?.uploadStatus === "processing";
      return processing ? PROCESSING_POLL_MS : false;
    },
  });
}

/**
 * El siguiente ID libre de la categoría. Siempre se pide de nuevo al elegir la categoría (otro
 * admin pudo registrar uno). No cuelga de `['admin','videos']`: registrar no debe cambiar el ID
 * del formulario que se acaba de enviar.
 */
export function useNextVideoId(sport: string | null, category: string | null) {
  const { videos } = useContainer();
  return useQuery({
    queryKey: ["admin", "next-video-id", sport, category],
    queryFn: () => videos.nextId(sport!, category!),
    enabled: Boolean(sport && category),
    staleTime: 0,
  });
}

export function useRegisterVideo() {
  const { videos } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (draft: VideoDraft) => registerVideo(videos, draft),
    onSuccess: (video) => {
      queryClient.setQueryData(videoKey(video.id), video);
      void queryClient.invalidateQueries({ queryKey: LISTS });
    },
  });
}

export function useUpdateVideo(id: string) {
  const { videos } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: VideoChanges) => videos.update(id, changes),
    onSuccess: (video: VideoDetail) => {
      queryClient.setQueryData(videoKey(id), video);
      void queryClient.invalidateQueries({ queryKey: LISTS });
    },
  });
}

/**
 * Borrar. Si sale bien, el detalle queda marcado como viejo sin pedirlo otra vez (la página sigue
 * montada hasta que se navega); si un plan empezó a usarlo, se pide de nuevo para que la página
 * muestre dónde.
 */
export function useDeleteVideo(id: string) {
  const { videos } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => videos.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: videoKey(id), refetchType: "none" });
      void queryClient.invalidateQueries({ queryKey: LISTS });
    },
    onError: (error) => {
      if (error instanceof AppError && error.code === "VIDEO_IN_USE") {
        void queryClient.invalidateQueries({ queryKey: videoKey(id) });
      }
    },
  });
}

/** Crear o editar una categoría cambia los filtros, el registro y los nombres de la lista. */
export function useCreateCategory() {
  const { videos } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCategoryInput) => createCategory(videos, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SPORTS }),
  });
}

export function useUpdateCategory() {
  const { videos } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, changes }: { id: string; changes: CategoryChanges }) =>
      videos.updateCategory(id, changes),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SPORTS }),
  });
}
