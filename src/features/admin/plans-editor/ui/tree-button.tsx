"use client";

import type { ComponentProps, MouseEvent } from "react";

import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";

type TreeButtonProps = ComponentProps<typeof Button> & {
  /** Otra edición del árbol se está guardando: el botón espera, pero no pierde el foco. */
  busy: boolean;
};

/**
 * Botón de una acción del árbol. Mientras se guarda otra edición queda `aria-disabled` (y no hace
 * nada) en vez de `disabled`: así el botón que se acaba de usar conserva el foco del teclado.
 */
export function TreeButton({ busy, onClick, className, ...props }: TreeButtonProps) {
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    if (busy) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  }

  return (
    <Button
      {...props}
      aria-disabled={busy || undefined}
      className={cn("aria-disabled:opacity-50", className)}
      onClick={handleClick}
    />
  );
}
