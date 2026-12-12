"use client";

import { Circle, CircleCheck, Moon } from "lucide-react";
import { useEffect, useRef } from "react";

import { cn } from "@/shared/lib/utils";

import { weekProgress, type Day, type Week } from "../domain/plan";

type WeekDayNavProps = {
  weeks: Week[];
  selectedId: string;
  onSelect: (dayId: string) => void;
};

/**
 * Semanas y días del nivel (issue #187). En escritorio, una lista vertical a la izquierda de la
 * rutina; en celular, una fila de semanas que se desliza de lado (cada semana con sus días), para
 * que la rutina no quede debajo de 12 botones. El mismo DOM para los dos: sin duplicar botones.
 */
export function WeekDayNav({ weeks, selectedId, onSelect }: WeekDayNavProps) {
  const listRef = useRef<HTMLOListElement>(null);
  const selectedRef = useRef<HTMLButtonElement>(null);

  // Al entrar, la semana del día abierto queda a la vista: en celular se desliza la fila; en
  // escritorio, la columna fija si las semanas no caben. Sin scrollIntoView, que movería también
  // la página. Solo al montar: después, el alumno las mueve a su gusto.
  useEffect(() => {
    const list = listRef.current;
    const week = selectedRef.current?.closest<HTMLElement>("[data-week]");
    if (!list || !week) return;
    // El <ol> es `relative`: offsetLeft y offsetTop de la semana son relativos a él.
    if (list.scrollWidth > list.clientWidth) list.scrollLeft = week.offsetLeft - 16;
    const column = list.closest<HTMLElement>("[data-nav-column]");
    if (column && column.scrollHeight > column.clientHeight) {
      column.scrollTop = list.offsetTop + week.offsetTop - 8;
    }
  }, []);

  return (
    <nav aria-labelledby="semanas-y-dias">
      <h2 id="semanas-y-dias" className="sr-only">
        Semanas
      </h2>
      {/* `relative`: los textos sr-only de las semanas fuera de la vista quedan recortados por el
          scroll de la fila (si no, ensanchan la página en celular). */}
      <ol
        ref={listRef}
        className="relative -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 lg:mx-0 lg:flex-col lg:gap-5 lg:overflow-visible lg:px-0 lg:pb-0"
      >
        {weeks.map((week) => {
          const { completed, total } = weekProgress(week);
          return (
            <li
              key={week.number}
              data-week
              className="bg-card flex w-40 shrink-0 snap-start flex-col gap-1 rounded-lg border p-2 lg:w-auto lg:border-0 lg:bg-transparent lg:p-0"
            >
              <h3 className="flex items-baseline justify-between gap-2 px-2 pt-1 text-sm font-semibold">
                Semana {week.number}
                <span className="text-muted-foreground text-xs font-normal tabular-nums">
                  {completed}/{total}
                  <span className="sr-only"> días completados</span>
                </span>
              </h3>
              {week.days.length === 0 ? (
                <p className="text-muted-foreground px-2 py-2 text-xs">Sin días aún.</p>
              ) : (
                <ul className="flex flex-col">
                  {week.days.map((day) => (
                    <li key={day.id}>
                      <DayButton
                        day={day}
                        selected={day.id === selectedId}
                        ref={day.id === selectedId ? selectedRef : undefined}
                        onSelect={onSelect}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function DayButton({
  day,
  selected,
  ref,
  onSelect,
}: {
  day: Day;
  selected: boolean;
  ref?: React.Ref<HTMLButtonElement>;
  onSelect: (dayId: string) => void;
}) {
  const done = day.completedAt !== null;
  const rest = day.blocks.length === 0;
  const title = day.title.trim();
  const showTitle = title && title.toLowerCase() !== `día ${day.number}`;
  const Icon = done ? CircleCheck : rest ? Moon : Circle;
  return (
    <button
      ref={ref}
      type="button"
      aria-current={selected ? "step" : undefined}
      onClick={() => onSelect(day.id)}
      className={cn(
        "hover:bg-accent focus-visible:ring-ring flex min-h-11 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none focus-visible:ring-2",
        selected && "bg-accent font-semibold",
      )}
    >
      <Icon
        className={cn("size-4 shrink-0", done ? "text-success" : "text-muted-foreground")}
        aria-hidden
      />
      <span className="flex min-w-0 flex-col leading-tight">
        <span>Día {day.number}</span>
        {showTitle && (
          <span className="text-muted-foreground truncate text-xs font-normal">{title}</span>
        )}
      </span>
      {done && <span className="sr-only">, completado</span>}
      {!done && rest && <span className="sr-only">, descanso</span>}
    </button>
  );
}
