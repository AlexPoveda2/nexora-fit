"use client";

import { LoaderCircle, TrendingUp } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { errorMessage } from "@/shared/lib/error-messages";
import { Button } from "@/shared/ui/button";
import { ErrorState } from "@/shared/ui/error-state";
import { FieldError } from "@/shared/ui/field-error";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Skeleton } from "@/shared/ui/skeleton";

import {
  isInvalidLevelUpDiscount,
  LEVEL_UP_DISCOUNT_MAX,
  LEVEL_UP_DISCOUNT_MIN,
  LEVEL_UP_DISCOUNT_RANGE_MESSAGE,
  type StoreSettings,
} from "../domain/store-settings";

import { useStoreSettings, useUpdateStoreSettings } from "./use-products";

const FIELD_ID = "descuento-nivel";

/**
 * «Descuento por subir de nivel» (politicas.md `NIV-4`) en /admin/productos: el porcentaje que
 * tiene quien ya compró el Básico al comprar el Intermedio. Cambiarlo se puede deshacer, así que se
 * guarda sin confirmar (UX.md «Confirmaciones»); vale para las compras nuevas.
 */
export function LevelUpDiscountCard() {
  const settings = useStoreSettings();
  return (
    <section
      aria-labelledby={`${FIELD_ID}-titulo`}
      className="bg-card flex w-full max-w-2xl flex-col gap-4 rounded-lg border p-4 md:p-5"
    >
      <h2 id={`${FIELD_ID}-titulo`} className="flex items-center gap-3 text-base font-semibold">
        {/* Pastilla del título de un cuadro del panel (VISUAL.md «Color en el panel»). */}
        <span
          aria-hidden
          className="bg-cta/10 text-cta flex size-9 shrink-0 items-center justify-center rounded-md"
        >
          <TrendingUp className="size-5" />
        </span>
        Descuento por subir de nivel
      </h2>
      <p className="text-muted-foreground text-sm">
        Quien compró el Básico de un deporte (suelto o en el Pack Básico) tiene este descuento al
        comprar el Intermedio de ese deporte, también al renovarlo. Quien compró el Pack Básico lo
        tiene en el Pack Intermedio. Con 0 % no hay descuento. Los cambios valen para las compras
        nuevas.
      </p>
      {settings.data ? (
        <DiscountForm settings={settings.data} />
      ) : settings.isPending ? (
        <Skeleton className="h-11 w-full max-w-xs" aria-label="Cargando el descuento" />
      ) : (
        <ErrorState
          className="py-4"
          message={errorMessage(settings.error)}
          onRetry={() => void settings.refetch()}
        />
      )}
    </section>
  );
}

function DiscountForm({ settings }: { settings: StoreSettings }) {
  const [value, setValue] = useState(String(settings.levelUpDiscountPct));
  const save = useUpdateStoreSettings();
  const invalid = save.isError && isInvalidLevelUpDiscount(save.error);
  const error = save.isError
    ? invalid
      ? LEVEL_UP_DISCOUNT_RANGE_MESSAGE
      : errorMessage(save.error)
    : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (save.isPending) return;
    save.mutate(
      { current: settings, levelUpDiscount: value },
      {
        onSuccess: (saved) => {
          setValue(String(saved.levelUpDiscountPct));
          toast.success(
            saved.levelUpDiscountPct === 0
              ? "Descuento por subir de nivel apagado"
              : `Descuento por subir de nivel: ${saved.levelUpDiscountPct} %`,
          );
        },
        onError: (failure) => {
          if (isInvalidLevelUpDiscount(failure)) document.getElementById(FIELD_ID)?.focus();
        },
      },
    );
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={FIELD_ID}>Porcentaje</Label>
        <div className="flex items-center gap-2">
          <Input
            id={FIELD_ID}
            inputMode="numeric"
            autoComplete="off"
            value={value}
            disabled={save.isPending}
            onChange={(event) => {
              setValue(event.target.value);
              if (save.isError) save.reset();
            }}
            aria-invalid={invalid ? true : undefined}
            aria-describedby={`${FIELD_ID}-ayuda${invalid ? ` ${FIELD_ID}-error` : ""}`}
            className="w-24 text-right tabular-nums"
          />
          <span aria-hidden className="text-muted-foreground">
            %
          </span>
        </div>
        <p id={`${FIELD_ID}-ayuda`} className="text-muted-foreground text-sm">
          Entero de {LEVEL_UP_DISCOUNT_MIN} a {LEVEL_UP_DISCOUNT_MAX} %.
        </p>
        <FieldError id={invalid ? `${FIELD_ID}-error` : `${FIELD_ID}-error-general`}>
          {error}
        </FieldError>
      </div>
      <Button type="submit" disabled={save.isPending} className="w-full sm:w-fit">
        {save.isPending ? (
          <>
            <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
            Guardando…
          </>
        ) : (
          "Guardar descuento"
        )}
      </Button>
    </form>
  );
}
