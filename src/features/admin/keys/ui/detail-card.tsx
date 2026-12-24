import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

/** Cuadro del detalle (panel): fondo `card`, borde y el radio del panel. */
export const cardClass = "bg-card overflow-hidden rounded-lg border";

/** Iniciales del avatar (decorativo): las dos primeras palabras del nombre. */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

/**
 * Avatar del alumno: iniciales en `font-display` sobre `cta` (VISUAL.md, «Color en el panel»).
 * `muted` en las listas, donde muchos rojos seguidos dejarían de marcar nada.
 */
export function Avatar({
  name,
  muted = false,
  className = "size-14 text-2xl",
}: {
  name: string;
  muted?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "font-display flex shrink-0 items-center justify-center rounded-full tracking-wide",
        muted ? "bg-muted text-foreground" : "bg-cta text-cta-foreground",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

/** Título de un cuadro con su ícono en una pastilla roja suave (acento del panel, decorativo). */
export function CardTitle({
  id,
  icon: Icon,
  children,
}: {
  id: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <h2 id={id} className="flex items-center gap-3 text-base font-semibold">
      <span
        aria-hidden
        className="bg-cta/10 text-cta flex size-9 shrink-0 items-center justify-center rounded-md"
      >
        <Icon className="size-5" />
      </span>
      {children}
    </h2>
  );
}

export function Section({
  id,
  title,
  icon,
  count,
  children,
}: {
  id: string;
  title: string;
  icon: LucideIcon;
  /** Se muestra en una píldora junto al título; `null` u omitido, sin número. */
  count?: number | null;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-titulo`} className={cardClass}>
      <div className="border-b px-4 py-3">
        <CardTitle id={`${id}-titulo`} icon={icon}>
          {title}
          {count ? (
            <span className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs font-medium tabular-nums">
              {" "}
              {count}
            </span>
          ) : null}
        </CardTitle>
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-muted-foreground px-4 py-4 text-sm">{children}</p>;
}

export function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-muted-foreground text-sm">{term}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

// Filas dentro de un cuadro: las separa `divide-y` de la lista.
export const rowClass =
  "flex flex-col gap-1 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-3";
