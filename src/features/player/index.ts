// API pública de player (reproductor con marca de agua). La rutina del alumno, las técnicas, la
// muestra gratis y la vista previa del panel montan VideoPlayer o VideoModal.
export type { Playback, VideoSource } from "./domain/playback";
export { VideoModal, type ModalVideo } from "./ui/video-modal";
export { VideoPlayer } from "./ui/video-player";
