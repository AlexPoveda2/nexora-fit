import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";

import { createCategory, type CreateCategoryInput } from "../application/use-cases/create-category";
import { registerVideo } from "../application/use-cases/register-video";
import type { CategoryChanges } from "../domain/category";
import type { VideoChanges, VideoDetail, VideoDraft } from "../domain/video";

export const videoKey = (id: string) => ["admin", "video", id] as const;
const LISTS = ["admin", "videos"] as const;
const SPORTS = ["admin", "sports"] as const;

/** Detalle de un video con los planes que lo usan. */
export function useVideo(id: string) {
  const { videos } = useContainer();
  return useQuery({
    queryKey: videoKey(id),
    queryFn: () => videos.get(id),
    staleTime: 30_000,
  });
}

/**
 * El siguiente ID libre de la categoría. Cuelga de `['admin','videos']`: registrar un video lo
 * invalida junto con las listas. Siempre se pide de nuevo (otro admin pudo registrar uno).
 */
export function useNextVideoId(sport: string | null, category: string | null) {
  const { videos } = useContainer();
  return useQuery({
    queryKey: [...LISTS, "next-id", sport, category],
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

export function useDeleteVideo(id: string) {
  const { videos } = useContainer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => videos.remove(id),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: videoKey(id) });
      void queryClient.invalidateQueries({ queryKey: LISTS });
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
