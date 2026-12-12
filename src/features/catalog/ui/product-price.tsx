import { cn } from "@/shared/lib/utils";
import { PriceTag } from "@/shared/ui/price-tag";

import {
  advertisedPrice,
  durationsLabel,
  type PackOffer,
  type ProductRef,
} from "../domain/catalog";

function isPack(product: ProductRef | PackOffer): product is PackOffer {
  return "fullPriceCop" in product;
}

/**
 * Precio de un plan o del pack en las páginas de venta (issue #200, politicas.md `DUR-1`): con
 * varias duraciones a la venta, «Desde» el de la más barata y, si `showDurations`, cuáles hay
 * («En 1 mes, 3 meses o 1 año»). En el pack, el tachado es el de esa misma duración.
 */
export function ProductPrice({
  product,
  size = "lg",
  tone = "default",
  showDurations = false,
  className,
}: {
  product: ProductRef | PackOffer;
  size?: "sm" | "lg";
  tone?: "default" | "on-cta";
  showDurations?: boolean;
  className?: string;
}) {
  const advertised = advertisedPrice<ProductRef["options"][number]>(product);
  const beforeCop = isPack(product)
    ? (product.options.find((option) => option.months === advertised.option?.months)
        ?.fullPriceCop ?? product.fullPriceCop)
    : undefined;
  const durations = showDurations ? durationsLabel(product.options) : null;
  const price = (
    <PriceTag
      priceCop={advertised.priceCop}
      beforeCop={beforeCop}
      from={advertised.from}
      size={size}
      tone={tone}
    />
  );
  if (!durations) return className ? <div className={className}>{price}</div> : price;
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      {price}
      <p
        className={cn(
          "text-sm",
          tone === "on-cta" ? "text-cta-foreground" : "text-muted-foreground",
        )}
      >
        {durations}
      </p>
    </div>
  );
}
