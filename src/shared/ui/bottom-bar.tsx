"use client";

import { useCallback, type ComponentProps } from "react";

// Barras fijas abajo (navegación inferior del panel, BuyBar, «Guardar día»). Los avisos de sonner
// salen encima de ellas en vez de taparlas (#142): `--bottom-bars` es lo que ocupan medido desde
// el borde de abajo, con el área segura incluida, y el `Toaster` lo suma a su margen.
const VAR = "--bottom-bars";
const bars = new Set<HTMLElement>();
let observer: ResizeObserver | null = null;

function update() {
  let top = window.innerHeight;
  for (const bar of bars) {
    const rect = bar.getBoundingClientRect();
    // Oculta (`lg:hidden`) mide 0: no cuenta.
    if (rect.height > 0) top = Math.min(top, rect.top);
  }
  const inset = Math.round(window.innerHeight - top);
  const root = document.documentElement.style;
  if (inset > 0) root.setProperty(VAR, `${inset}px`);
  else root.removeProperty(VAR);
}

/**
 * `ref` para una barra fija abajo. Se mide al montar y cada vez que cambia de tamaño (al cruzar un
 * breakpoint, al mostrar un error); al desmontar deja de contar.
 */
export function useBottomBar<T extends HTMLElement>() {
  return useCallback((node: T | null) => {
    if (!node) return;
    bars.add(node);
    observer ??= new ResizeObserver(update);
    observer.observe(node);
    update();
    return () => {
      bars.delete(node);
      observer?.unobserve(node);
      update();
    };
  }, []);
}

/** Un `div` fijo abajo que se registra con `useBottomBar` (para componentes de servidor). */
export function BottomBar(props: ComponentProps<"div">) {
  const ref = useBottomBar<HTMLDivElement>();
  return <div ref={ref} {...props} />;
}
