import Link from "next/link";

import { checkoutHref } from "@/shared/domain/durations";
import { formatCop } from "@/shared/lib/format-cop";
import { BottomBar } from "@/shared/ui/bottom-bar";
import { Button } from "@/shared/ui/button";

import { advertisedPrice, type ProductRef } from "../domain/catalog";

import { ProductPrice } from "./product-price";

type BuyBarProps = {
  planName: string;
  /** `null` si el plan no tiene producto activo: no se puede comprar. */
  product: ProductRef | null;
  /** `null` si el pack no está a la venta: no se ofrece. */
  pack: ProductRef | null;
};

// Precio y compra (planeación §4.8, COMPONENTES.md y «Elementos fijos» de VISUAL.md del design
// system). Dos presentaciones de lo mismo:
// - Tarjeta: en lg+ va fija al lado del contenido (`sticky top-20`); por debajo de lg queda al
//   final de la página, con el enlace al pack.
// - Barra fija abajo, solo por debajo de lg: precio y "Comprar" siempre a mano. Lleva
//   `data-buy-bar` para que el <body> reserve su alto (layout raíz) y no tape el footer.
export function BuyBar({ planName, product, pack }: BuyBarProps) {
  const packPrice = pack ? advertisedPrice(pack) : null;
  return (
    <>
      <section
        aria-labelledby="compra-titulo"
        className="bg-card text-card-foreground flex flex-col gap-4 rounded-lg border p-4 md:p-6 lg:sticky lg:top-20"
      >
        <h2 id="compra-titulo" className="text-xl font-semibold">
          Plan de {planName}
        </h2>
        {product ? (
          <>
            <ProductPrice product={product} showDurations />
            <Button asChild variant="cta" size="lg" className="w-full">
              <Link href={checkoutHref(product.slug)}>Comprar plan de {planName}</Link>
            </Button>
          </>
        ) : (
          <p className="text-muted-foreground">Pronto a la venta</p>
        )}
        {pack && packPrice && (
          <Link
            href="/pack-completo"
            className="inline-flex min-h-11 items-center self-start text-sm underline underline-offset-4 hover:no-underline"
          >
            {/* Un solo hijo: en un flex, el espacio antes del precio se perdería. min-h-11 da
                los 44 px de objetivo táctil («Accesibilidad» de UX.md del design system). */}
            <span>
              o llévate el pack completo {packPrice.from ? "desde" : "por"}{" "}
              <span className="whitespace-nowrap">{formatCop(packPrice.priceCop)}</span>
            </span>
          </Link>
        )}
      </section>

      {product && (
        <BottomBar
          data-buy-bar
          className="bg-background/95 px-safe fixed inset-x-0 bottom-0 z-30 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
        >
          {/* 64 px con el borde incluido («Elementos fijos» de VISUAL.md), igual al padding que
              reserva el body. */}
          <div className="mx-auto flex h-[calc(4rem-1px)] w-full max-w-6xl items-center justify-between gap-4 px-4 md:px-6">
            <ProductPrice product={product} size="sm" />
            <Button asChild variant="cta">
              <Link href={checkoutHref(product.slug)} aria-label={`Comprar plan de ${planName}`}>
                Comprar
              </Link>
            </Button>
          </div>
        </BottomBar>
      )}
    </>
  );
}
