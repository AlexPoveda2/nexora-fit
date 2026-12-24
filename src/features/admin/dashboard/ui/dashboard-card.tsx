import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

/**
 * Un cuadro del dashboard con su título (un `h3` dentro de la sección del reporte). Como los
 * cuadros del panel (VISUAL.md, «Color en el panel»): el ícono del título en una pastilla roja
 * suave, decorativa; el radio es el del panel (`rounded-lg`, 12 px).
 */
export function DashboardCard({
  title,
  icon: Icon,
  description,
  action,
  className,
  children,
}: {
  title: string;
  icon: LucideIcon;
  description?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className={cn("bg-card flex min-w-0 flex-col gap-4 rounded-lg border p-4 md:p-5", className)}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden
            className="bg-cta/10 text-cta flex size-9 shrink-0 items-center justify-center rounded-md"
          >
            <Icon className="size-5" />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <h3 className="font-semibold">{title}</h3>
            {description ? <p className="text-muted-foreground text-sm">{description}</p> : null}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
