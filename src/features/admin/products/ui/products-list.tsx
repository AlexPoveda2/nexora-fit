"use client";

import { PackageOpen, Pencil } from "lucide-react";
import { useState } from "react";

import { errorMessage } from "@/shared/lib/error-messages";
import { formatCop } from "@/shared/lib/format-cop";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table";

import { formatProductDuration, PRODUCT_TYPE_LABEL, type Product } from "../domain/product";

import { LevelUpDiscountCard } from "./level-up-discount-card";
import { ProductForm } from "./product-form";
import { useProducts } from "./use-products";

/**
 * /admin/productos (spec `ProductsTable`, TF-40): precio en COP, duración y si se vende. Tabla desde
 * `md`; en celular, una tarjeta por producto (UX.md). «Editar» abre el formulario, que confirma
 * antes de guardar.
 */
export function ProductsList() {
  const products = useProducts();
  const [editing, setEditing] = useState<Product | null>(null);

  return (
    <div className="flex flex-col gap-6 px-4 py-6 lg:px-8 lg:py-10">
      <div className="flex flex-col gap-2">
        {/* En celular, el título ya está en la barra superior de AdminShell. */}
        <h1 className="font-display text-display-2 tracking-[0.01em] max-lg:sr-only">Productos</h1>
        <p className="text-muted-foreground max-w-prose text-sm">
          Los cambios valen para las compras nuevas: las órdenes ya creadas conservan su precio y su
          duración.
        </p>
      </div>
      {products.data ? (
        products.data.length === 0 ? (
          <EmptyState icon={PackageOpen} title="Todavía no hay productos" />
        ) : (
          <ProductsTable products={products.data} onEdit={setEditing} />
        )
      ) : products.isPending ? (
        <div className="flex flex-col gap-3" aria-busy aria-label="Cargando los productos">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-24 w-full md:h-12" />
          ))}
        </div>
      ) : (
        <ErrorState
          message={errorMessage(products.error)}
          onRetry={() => void products.refetch()}
        />
      )}
      <LevelUpDiscountCard />
      {/* key: cada producto abre su formulario desde cero. */}
      <ProductForm key={editing?.id} product={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function ProductsTable({
  products,
  onEdit,
}: {
  products: Product[];
  onEdit: (product: Product) => void;
}) {
  return (
    <>
      <ul className="flex flex-col gap-3 md:hidden" aria-label="Productos">
        {products.map((product) => (
          <li key={product.id} className="border-border flex flex-col gap-3 rounded-lg border p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className="font-medium break-words">{product.name}</p>
                <p className="text-muted-foreground text-sm">
                  {PRODUCT_TYPE_LABEL[product.type]} · {formatProductDuration(product)}
                </p>
              </div>
              <ActiveBadge active={product.active} />
            </div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-lg font-semibold tabular-nums">{formatCop(product.priceCop)}</p>
              <EditButton product={product} onEdit={onEdit} />
            </div>
          </li>
        ))}
      </ul>

      <Table containerClassName="hidden rounded-lg border md:block">
        <TableHeader>
          <TableRow>
            <TableHead>Producto</TableHead>
            <TableHead>Tipo</TableHead>
            <TableHead className="text-right">Precio</TableHead>
            <TableHead className="text-right">Duración</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead>
              <span className="sr-only">Acciones</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {products.map((product) => (
            <TableRow key={product.id}>
              <TableCell>
                <div className="flex flex-col">
                  <span className="font-medium">{product.name}</span>
                  <span className="text-muted-foreground font-mono text-xs">{product.slug}</span>
                </div>
              </TableCell>
              <TableCell className="text-muted-foreground">
                {PRODUCT_TYPE_LABEL[product.type]}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatCop(product.priceCop)}
              </TableCell>
              <TableCell className="text-muted-foreground text-right tabular-nums">
                {formatProductDuration(product)}
              </TableCell>
              <TableCell>
                <ActiveBadge active={product.active} />
              </TableCell>
              <TableCell className="text-right">
                <EditButton product={product} onEdit={onEdit} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}

function ActiveBadge({ active }: { active: boolean }) {
  return active ? (
    <Badge variant="success">Activo</Badge>
  ) : (
    <Badge variant="neutral">Inactivo</Badge>
  );
}

function EditButton({ product, onEdit }: { product: Product; onEdit: (product: Product) => void }) {
  return (
    <Button
      variant="outline"
      data-editar={product.id}
      onClick={() => onEdit(product)}
      aria-label={`Editar ${product.name}`}
    >
      <Pencil aria-hidden />
      Editar
    </Button>
  );
}
