"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";
import {
  CircleCheckIcon,
  InfoIcon,
  TriangleAlertIcon,
  CircleAlertIcon,
  Loader2Icon,
} from "lucide-react";

// Sin next-themes: no hay selector de tema (nexorafit-design-system, docs/ADOPCION.md). Los colores
// del toast ya siguen el tema oscuro de la sección que los rodea a través de las variables
// --popover* (cambian solas bajo .dark).
// Márgenes de sonner (24 px; 16 px por debajo de 600 px) más el área segura de iOS (#134): abajo no
// tapan el indicador de inicio y a los lados no quedan bajo la muesca en horizontal. Abajo, si hay
// barras fijas (`useBottomBar`), salen encima de ellas (#142); su alto ya trae el área segura.
function safeOffset(px: number): ToasterProps["offset"] {
  return {
    top: `calc(${px}px + env(safe-area-inset-top))`,
    right: `calc(${px}px + env(safe-area-inset-right))`,
    bottom: `calc(${px}px + var(--bottom-bars, env(safe-area-inset-bottom)))`,
    left: `calc(${px}px + env(safe-area-inset-left))`,
  };
}

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      offset={safeOffset(24)}
      mobileOffset={safeOffset(16)}
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <CircleAlertIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
