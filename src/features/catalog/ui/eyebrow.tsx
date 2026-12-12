import { cn } from "@/shared/lib/utils";

// Antetítulo de cada sección de la landing («Cómo funciona», «Precios»…): texto pequeño en
// mayúsculas con una raya roja delante. La raya es el único acento rojo que no vende: decorativa,
// fuera del árbol de accesibilidad, y el texto nunca va en rojo (rojo sobre negro no pasa AA en
// texto pequeño, «Contraste» de VISUAL.md).
export function Eyebrow({ children, className }: { children: string; className?: string }) {
  return (
    <p
      className={cn(
        "text-muted-foreground flex items-center gap-3 text-xs font-semibold tracking-[0.2em] uppercase",
        className,
      )}
    >
      <span aria-hidden className="bg-cta h-0.5 w-6 shrink-0" />
      {children}
    </p>
  );
}
