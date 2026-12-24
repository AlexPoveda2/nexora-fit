import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

/**
 * Pantalla del panel que ocupa justo el alto visible: en celular, entre la barra superior (56 px,
 * 64 px desde `md`) y la navegación inferior (64 px + área segura) de AdminShell; desde `lg`, todo
 * el alto. La página no se desplaza: lo hace el cuadro que la pantalla marque con
 * `min-h-0 flex-1 overflow-auto` (Ventas y Alumnos: título y filtros fijos, la lista se desplaza).
 *
 * Con menos de 384 px de alto (un celular acostado) deja de ajustarse y la página vuelve a
 * desplazarse: el cuadro nunca queda de unos pocos píxeles.
 */
export function AdminScreen({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        "flex h-[calc(100dvh-7.5rem-env(safe-area-inset-bottom))] min-h-96 flex-col md:h-[calc(100dvh-8rem-env(safe-area-inset-bottom))] lg:h-dvh",
        className,
      )}
    >
      {children}
    </div>
  );
}
