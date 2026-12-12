"use client";

import { useId } from "react";

import { formatMonths } from "@/shared/domain/durations";
import { formatCop } from "@/shared/lib/format-cop";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/radio-group";

import type { DurationOption } from "../domain/quote";

/**
 * Elegir la duración del plan o el pack (politicas.md `DUR-1`, `PAK-3`): una tarjeta por duración
 * a la venta, con su precio sin crédito. Dos columnas también a 360 px: «12 meses» y el precio
 * caben, y las 4 quedan a la vista sin bajar.
 */
export function DurationPicker({
  options,
  value,
  onChange,
  disabled = false,
}: {
  options: DurationOption[];
  value: number;
  onChange: (months: number) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">Duración</legend>
      <RadioGroup
        value={String(value)}
        onValueChange={(next) => onChange(Number(next))}
        disabled={disabled}
        className="grid-cols-2 gap-2"
      >
        {options.map((option) => {
          const itemId = `${id}-${option.months}`;
          return (
            <label
              key={option.months}
              htmlFor={itemId}
              className="border-border has-data-checked:border-primary has-data-checked:bg-background has-[:focus-visible]:ring-ring/50 flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 has-disabled:cursor-not-allowed has-[:focus-visible]:ring-3"
            >
              <RadioGroupItem value={String(option.months)} id={itemId} className="mt-0.5" />
              <span className="flex flex-col">
                <span className="font-medium">{formatMonths(option.months)}</span>
                <span className="text-muted-foreground text-sm tabular-nums">
                  {formatCop(option.priceCop)}
                </span>
              </span>
            </label>
          );
        })}
      </RadioGroup>
    </fieldset>
  );
}
