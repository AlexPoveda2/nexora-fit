"use client";

import { Check } from "lucide-react";
import { useState } from "react";

import { cn } from "@/shared/lib/utils";

import type { LevelName } from "../domain/catalog";
import { levelFacts, videosLabel } from "../domain/landing";
import { levelLabel } from "../domain/levels";
import type { LevelSummary } from "../domain/public-plan";

type LevelPanelProps = {
  planName: string;
  levels: LevelSummary[];
  /** Videos de técnica del plan (son los mismos en los dos niveles); `null` si no se sabe. */
  videos: number | null;
  equipment: string[];
  /** El nivel elegido, si lo controla quien lo usa (la compra lleva ese nivel). */
  selected?: LevelName;
  onSelect?: (level: LevelName) => void;
};

// Selector Básico / Intermedio de la tarjeta de un deporte en la landing y lo que trae cada
// nivel, con los datos de /plans/{slug}. Botones con `aria-pressed` en un grupo con nombre (no
// pestañas: no hay paneles que anunciar, solo cambia la lista de abajo). Seleccionado en
// `primary`, nunca en rojo («No es rojo: pestañas», VISUAL.md).
export function LevelPanel({
  planName,
  levels,
  videos,
  equipment,
  selected: controlled,
  onSelect,
}: LevelPanelProps) {
  const [own, setOwn] = useState<LevelName | undefined>(levels[0]?.level);
  const selected = controlled ?? own;
  const setSelected = (next: LevelName) => {
    setOwn(next);
    onSelect?.(next);
  };
  const level = levels.find((item) => item.level === selected) ?? levels[0];
  if (!level) return null;

  const facts = [...(videos ? [videosLabel(videos)] : []), ...levelFacts(level)];

  return (
    <div className="flex flex-col gap-4">
      {levels.length > 1 && (
        <div
          role="group"
          aria-label={`Nivel de ${planName}`}
          className="grid grid-cols-2 gap-1 rounded-md border p-1"
        >
          {levels.map((item) => {
            const pressed = item.level === level.level;
            return (
              <button
                key={item.level}
                type="button"
                aria-pressed={pressed}
                onClick={() => setSelected(item.level)}
                className={cn(
                  "focus-visible:ring-ring min-h-11 rounded-sm text-sm font-semibold tracking-wide uppercase transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none",
                  pressed
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {levelLabel(item.level)}
              </button>
            );
          })}
        </div>
      )}

      <p>{level.outcome}</p>
      <ul className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
        {facts.map((fact) => (
          <li key={fact} className="flex gap-2">
            <Check aria-hidden className="mt-0.5 size-4 shrink-0" />
            {fact}
          </li>
        ))}
      </ul>
      {equipment.length > 0 && (
        <p className="text-muted-foreground text-sm">Necesitas: {equipment.join(", ")}.</p>
      )}
    </div>
  );
}
