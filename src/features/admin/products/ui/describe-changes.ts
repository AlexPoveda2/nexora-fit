import { formatCop } from "@/shared/lib/format-cop";

import { formatAccessDays, type Product, type ProductChanges } from "../domain/product";

/** Cada cambio en una línea, para confirmarlo antes de guardar. */
export function describeChanges(changes: ProductChanges, product: Product): string[] {
  const lines: string[] = [];
  if (changes.priceCop !== undefined) {
    lines.push(`Precio: ${formatCop(product.priceCop)} → ${formatCop(changes.priceCop)}`);
  }
  if (changes.accessDays !== undefined) {
    lines.push(
      `Duración: ${formatAccessDays(product.accessDays)} → ${formatAccessDays(changes.accessDays)}`,
    );
  }
  if (changes.active === false) lines.push("Se desactiva: deja de venderse en la tienda.");
  if (changes.active === true) lines.push("Se activa: vuelve a venderse en la tienda.");
  return lines;
}
