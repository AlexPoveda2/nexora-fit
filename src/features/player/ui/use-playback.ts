import { useQuery } from "@tanstack/react-query";

import { useContainer } from "@/core/use-container";
import { PLAYBACK_QUERY_KEY } from "@/shared/lib/student-session";

// La firma dura 2 h; en caché se guarda como mucho 30 min (guía front §9.4, planeación front §6):
// al volver a abrir un video después de eso se pide otra.
const THIRTY_MINUTES = 30 * 60_000;

/** `GET /videos/{id}/playback` solo cuando la persona pide reproducir (`enabled`). */
export function usePlayback(videoId: string, enabled: boolean) {
  const { playback } = useContainer();
  return useQuery({
    queryKey: [...PLAYBACK_QUERY_KEY, videoId],
    queryFn: () => playback.get(videoId),
    enabled,
    staleTime: THIRTY_MINUTES,
    gcTime: THIRTY_MINUTES,
    // Una firma nueva en segundo plano reiniciaría el video que se está viendo: solo se pide otra
    // al volver a abrirlo o con «Reintentar».
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
