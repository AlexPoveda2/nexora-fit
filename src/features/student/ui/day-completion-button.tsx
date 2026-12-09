"use client";

import { Circle, CircleCheck } from "lucide-react";

import { Button } from "@/shared/ui/button";

import type { Day, LevelName } from "../domain/plan";

import { useDayCompletion } from "./use-day-completion";

type DayCompletionButtonProps = { slug: string; level: LevelName; day: Day };

/**
 * Botón de día completado (UX.md «Día completado»): `outline lg` a todo el ancho con
 * `aria-pressed`; se marca y se desmarca con el mismo botón. Pinta lo que dice la caché, que la
 * mutación cambia al instante.
 */
export function DayCompletionButton({ slug, level, day }: DayCompletionButtonProps) {
  const completion = useDayCompletion(slug, level, day.id);
  const completed = day.completedAt !== null;
  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      className="w-full"
      aria-pressed={completed}
      onClick={() => {
        // PUT y DELETE del mismo día en paralelo podrían llegar en otro orden: uno a la vez. El
        // botón no se deshabilita para no perder el foco; el clic se ignora mientras guarda.
        if (completion.isPending) return;
        completion.mutate(!completed);
      }}
    >
      {completed ? (
        <>
          <CircleCheck className="text-success" aria-hidden />
          Día completado
        </>
      ) : (
        <>
          <Circle aria-hidden />
          Marcar día completado
        </>
      )}
    </Button>
  );
}
