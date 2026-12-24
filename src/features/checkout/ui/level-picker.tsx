"use client";

import { useId } from "react";

import {
  PURCHASE_LEVELS,
  purchaseLevelLabel,
  type PurchaseLevel,
} from "@/shared/domain/purchase-levels";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/radio-group";

// Qué es cada nivel, en una línea (politicas.md `NIV-1`). Igual para un plan y para el pack: el
// pack da ese nivel en los 4 deportes (`NIV-2`).
const LEVEL_HINTS: Record<PurchaseLevel, string> = {
  basic: "Para empezar: técnica y base.",
  intermediate: "Si ya entrenas: más intensidad.",
};

/**
 * Elegir el nivel de un plan o del pack (politicas.md `NIV-1`, `NIV-2`): Básico o Intermedio,
 * cada uno una compra aparte y al mismo precio. Mismas tarjetas que `DurationPicker`, pero una
 * debajo de la otra: así la línea de qué es cada nivel cabe entera a 360 px.
 */
export function LevelPicker({
  value,
  onChange,
  disabled = false,
}: {
  value: PurchaseLevel;
  onChange: (level: PurchaseLevel) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">Nivel</legend>
      <RadioGroup
        value={value}
        onValueChange={(next) => onChange(next as PurchaseLevel)}
        disabled={disabled}
        className="gap-2"
      >
        {PURCHASE_LEVELS.map((level) => {
          const itemId = `${id}-${level}`;
          return (
            <label
              key={level}
              htmlFor={itemId}
              className="border-border has-data-checked:border-primary has-data-checked:bg-background has-[:focus-visible]:ring-ring/50 flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 has-disabled:cursor-not-allowed has-[:focus-visible]:ring-3"
            >
              <RadioGroupItem value={level} id={itemId} className="mt-0.5" />
              <span className="flex flex-col">
                <span className="font-medium">{purchaseLevelLabel(level)}</span>
                <span className="text-muted-foreground text-sm">{LEVEL_HINTS[level]}</span>
              </span>
            </label>
          );
        })}
      </RadioGroup>
    </fieldset>
  );
}
