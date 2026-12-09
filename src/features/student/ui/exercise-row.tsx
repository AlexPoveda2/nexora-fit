import { Play } from "lucide-react";

import { Button } from "@/shared/ui/button";

import { exerciseDetails, type Exercise, type ExerciseVideo } from "../domain/plan";

type ExerciseRowProps = {
  exercise: Exercise;
  onPlay: (video: ExerciseVideo, exercise: Exercise) => void;
};

/**
 * Un ejercicio de la rutina (spec `ExerciseRow`): nombre, «4 rondas · 3 min · Descanso 1 min»,
 * notas de Sam en itálica y un botón de 44 px por video que abre el reproductor.
 */
export function ExerciseRow({ exercise, onPlay }: ExerciseRowProps) {
  const details = exerciseDetails(exercise);
  return (
    <div className="flex flex-col gap-2 py-3">
      <div className="flex flex-col gap-0.5">
        <p className="font-medium break-words">{exercise.name}</p>
        {details && <p className="text-muted-foreground text-sm break-words">{details}</p>}
        {exercise.notes && <p className="text-sm break-words italic">{exercise.notes}</p>}
      </div>
      {exercise.videos.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {exercise.videos.map((video) => (
            <li key={video.id} className="max-w-full">
              <Button
                type="button"
                variant="outline"
                className="h-auto min-h-11 max-w-full whitespace-normal"
                aria-label={`Ver video: ${video.title}`}
                onClick={() => onPlay(video, exercise)}
              >
                <Play aria-hidden />
                <span className="text-left break-words">{video.title}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
