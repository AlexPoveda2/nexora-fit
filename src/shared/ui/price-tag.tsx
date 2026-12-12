import { cn } from "@/shared/lib/utils";
import { formatCop } from "@/shared/lib/format-cop";
import { savingsPercent } from "@/shared/lib/savings";
import { Badge } from "@/shared/ui/badge";

type PriceTagProps = {
  priceCop: number;
  /** Precio tachado (p. ej. la suma de los 4 planes en el pack). Lo entrega la API; si no es mayor
   * que el vigente no se muestra (no hay descuento que anunciar). */
  beforeCop?: number;
  /** `lg` para bloques de venta; `sm` (text-display-3) para tarjetas. */
  size?: "sm" | "lg";
  /** `on-cta`: sobre la sección roja del pack, todo en blanco (nunca rojo sobre rojo). */
  tone?: "default" | "on-cta";
  /** «Desde»: se vende en varias duraciones y este es el precio de la más barata (issue #200). */
  from?: boolean;
  className?: string;
};

// PriceTag (COMPONENTES.md y «Precios» de UX.md del design system): precio vigente en `price` y
// Bebas Neue; el tachado va antes, en `muted-foreground`. El tachado no depende solo del estilo: un
// lector de pantalla oye "Antes $ 640.000, ahora $ 240.000" (texto oculto en vez de aria-label, que
// los lectores ignoran en elementos sin rol interactivo como <s>).
// Con tachado, insignia `cta` «Ahorra X %» después del precio (issue #115). Sobre la sección roja
// (`on-cta`) va invertida, blanca con texto rojo: una insignia roja no se ve sobre el rojo.
export function PriceTag({
  priceCop,
  beforeCop,
  size = "lg",
  tone = "default",
  from = false,
  className,
}: PriceTagProps) {
  const onCta = tone === "on-cta";
  const savings = savingsPercent(priceCop, beforeCop);
  return (
    <p className={cn("flex flex-wrap items-baseline gap-x-3 gap-y-1", className)}>
      {/* «Desde» primero: vale para el tachado y el precio («Desde $ 100.000 $ 40.000»). */}
      {from && (
        <span
          className={cn(
            "-mr-1.5 text-base font-medium",
            onCta ? "text-cta-foreground" : "text-muted-foreground",
          )}
        >
          Desde
        </span>
      )}
      {beforeCop !== undefined && beforeCop > priceCop && (
        <span className={cn("text-lg", onCta ? "text-cta-foreground" : "text-muted-foreground")}>
          <span className="sr-only">Antes </span>
          <s className="tabular-nums">{formatCop(beforeCop)}</s>
          <span className="sr-only">, ahora </span>
        </span>
      )}
      <span
        className={cn(
          "font-display tracking-[0.01em] tabular-nums",
          size === "lg" ? "text-price-lg" : "text-display-3",
          onCta ? "text-cta-foreground" : "text-price",
        )}
      >
        {formatCop(priceCop)}
      </span>
      {savings !== null && (
        <>
          {" "}
          <Badge variant="cta" className={cn("self-center", onCta && "bg-cta-foreground text-cta")}>
            Ahorra {savings} %
          </Badge>
        </>
      )}
    </p>
  );
}
