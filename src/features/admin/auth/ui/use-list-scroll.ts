import { useCallback } from "react";

// Dónde quedó el cuadro de cada vista de una lista. Solo en memoria de la pestaña (como la vuelta a
// Ventas, orders/ui/list-return.ts): no va a ningún almacenamiento.
const positions = new Map<string, number>();

/**
 * Ref para el cuadro que se desplaza en una lista de `AdminScreen`. `view` identifica lo que se ve
 * (lista, búsqueda, filtros y página): al cambiar, el cuadro vuelve arriba, y al volver a una vista
 * ya vista (p. ej. «‹ Ventas» desde el detalle) se pone donde quedó. La ventana ya no se desplaza,
 * así que el navegador no restaura nada por su cuenta.
 */
export function useListScroll(view: string) {
  return useCallback(
    (box: HTMLElement | null) => {
      if (!box) return;
      box.scrollTop = positions.get(view) ?? 0;
      const remember = () => positions.set(view, box.scrollTop);
      box.addEventListener("scroll", remember, { passive: true });
      return () => box.removeEventListener("scroll", remember);
    },
    [view],
  );
}
