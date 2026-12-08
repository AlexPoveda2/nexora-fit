"use client";

import { useCallback, type ComponentProps } from "react";

// Barras fijas abajo (navegación inferior del panel, BuyBar, «Guardar día»). Los avisos de sonner
// salen encima de ellas en vez de taparlas (#142): `--bottom-bars` es lo que ocupan medido desde
// el borde de abajo, con el área segura incluida, y el `Toaster` lo suma a su margen.
const VAR = "--bottom-bars";
const bars = new Set<HTMLElement>();
let observer: ResizeObserver | null = null;

function update() {
  // Desde el borde de abajo de la barra más baja (el del viewport de layout, donde se ubican las
  // barras y el Toaster) hasta el borde de arriba de la más alta. Sin usar `innerHeight`, que en
  // iOS con zoom es el viewport visual y en escritorio incluye la barra de scroll horizontal.
  let top = Infinity;
  let bottom = -Infinity;
  for (const bar of bars) {
    const rect = bar.getBoundingClientRect();
    // Oculta (`lg:hidden`) mide 0: no cuenta.
    if (rect.height <= 0) continue;
    top = Math.min(top, rect.top);
    bottom = Math.max(bottom, rect.bottom);
  }
  const inset = bottom > top ? Math.round(bottom - top) : 0;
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
    if (!observer) {
      observer = new ResizeObserver(update);
      // Cambios de lugar sin cambio de tamaño (rotar, el área segura de iOS).
      window.addEventListener("resize", update);
    }
    // border-box: también cuenta el padding del área segura.
    observer.observe(node, { box: "border-box" });
    update();
    return () => {
      bars.delete(node);
      observer?.unobserve(node);
      update();
    };
  }, []);
}

/** Un `div` fijo abajo que se registra con `useBottomBar` (para componentes de servidor). */
export function BottomBar(props: Omit<ComponentProps<"div">, "ref">) {
  const ref = useBottomBar<HTMLDivElement>();
  return <div {...props} ref={ref} />;
}
