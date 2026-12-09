"use client";

import { useRef } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog";

import { VideoPlayer } from "./video-player";

export type ModalVideo = { id: string; title: string; posterUrl?: string | null };

type VideoModalProps = {
  /** El video abierto; `null` = cerrado. */
  video: ModalVideo | null;
  onClose: () => void;
  /** Una línea bajo el título (p. ej. el ejercicio). */
  description?: string;
};

/**
 * Video en un `Dialog` (spec `VideoModal`): título, reproductor que arranca solo (se abrió con un
 * ▶) y descripción. A todo el ancho en celular, oscuro en cualquier área (se abre en un portal).
 * Al cerrar se desmonta el reproductor: se detiene y suelta la fuente.
 */
export function VideoModal({ video, onClose, description }: VideoModalProps) {
  // Se abre sin DialogTrigger (lo abre el ▶ de un ejercicio o de una técnica): el foco vuelve al
  // elemento que lo abrió, que es el que tenía el foco al abrirse.
  const opener = useRef<HTMLElement | null>(null);
  return (
    <Dialog open={video !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        onOpenAutoFocus={() => {
          opener.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(event) => {
          if (!opener.current?.isConnected) return;
          event.preventDefault();
          opener.current.focus();
        }}
        className="dark bg-background text-foreground max-w-[calc(100%-1rem)] gap-3 p-2 pt-4 sm:max-w-3xl sm:p-4"
      >
        {video ? (
          <>
            <DialogHeader className="pr-12 pl-2 sm:pl-0">
              <DialogTitle className="text-lg font-semibold break-words">{video.title}</DialogTitle>
              <DialogDescription className={description ? undefined : "sr-only"}>
                {description ?? `Video de técnica: ${video.title}`}
              </DialogDescription>
            </DialogHeader>
            <VideoPlayer
              videoId={video.id}
              title={video.title}
              posterUrl={video.posterUrl}
              autoPlay
            />
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
