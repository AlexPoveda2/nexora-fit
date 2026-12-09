"use client";

import { Search, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useState } from "react";

import { looksLikeAccessCode } from "@/features/access";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/shared/ui/sheet";

import type { ProductOption } from "../application/ports";
import { ORDER_STATUS_LABEL, ORDER_STATUSES, type OrderStatus } from "../domain/order";
import {
  activeFilterCount,
  isDay,
  SEARCH_MAX_LENGTH,
  withFilters,
  type OrderFilters,
} from "../domain/order-filters";

// Radix Select no admite "" como valor de una opción: «Todos» usa este.
const ALL = "all";
const SEARCH_DELAY_MS = 300;
const KEYS_PATH = "/admin/alumnos";

type OrderFiltersBarProps = {
  filters: OrderFilters;
  products: ProductOption[] | undefined;
  onChange: (filters: OrderFilters) => void;
};

/**
 * Búsqueda por referencia, correo o nombre y filtros por estado, producto y fechas (TF-59). Desde
 * `md`, todo en una fila; en celular, la búsqueda y «Filtros (n)», que abre un `Sheet` (UX.md,
 * tablas en el celular).
 */
export function OrderFiltersBar({ filters, products, onChange }: OrderFiltersBarProps) {
  const count = activeFilterCount(filters);
  const clear = () =>
    onChange(withFilters(filters, { status: null, productId: null, from: null, to: null }));

  return (
    <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
      <SearchField filters={filters} onChange={onChange} />

      <div className="hidden gap-3 md:flex md:flex-wrap md:items-end">
        <FilterFields filters={filters} products={products} onChange={onChange} idPrefix="fila" />
        {count > 0 ? (
          <Button variant="ghost" onClick={clear}>
            Quitar filtros
          </Button>
        ) : null}
      </div>

      <Sheet>
        <SheetTrigger asChild>
          <Button variant="outline" className="md:hidden">
            <SlidersHorizontal aria-hidden />
            {count > 0 ? `Filtros (${count})` : "Filtros"}
          </Button>
        </SheetTrigger>
        <SheetContent side="bottom" className="pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <SheetHeader>
            <SheetTitle>Filtros</SheetTitle>
            <SheetDescription>La lista cambia apenas eliges.</SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-4 px-4">
            <FilterFields
              filters={filters}
              products={products}
              onChange={onChange}
              idPrefix="hoja"
            />
          </div>
          <SheetFooter className="flex-row gap-3">
            <Button variant="outline" className="flex-1" disabled={count === 0} onClick={clear}>
              Quitar filtros
            </Button>
            <SheetClose asChild>
              <Button className="flex-1">Ver órdenes</Button>
            </SheetClose>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}

/**
 * La búsqueda espera a que se deje de escribir. Un código de acceso no se busca aquí: iría a la
 * URL y de ahí al historial y los logs (contrato §10.7). Se avisa y se ofrece Alumnos, que lo
 * busca por POST.
 */
function SearchField({ filters, onChange }: Omit<OrderFiltersBarProps, "products">) {
  const [text, setText] = useState(filters.q);
  const [synced, setSynced] = useState(filters.q);
  if (filters.q !== synced) {
    setSynced(filters.q);
    // Lo que se acaba de buscar desde este campo no lo pisa: se perdería el espacio del final, o
    // el código que se terminó de escribir por partes (se busca "" y el campo quedaría vacío).
    if (filters.q !== searchText(text)) setText(filters.q);
  }
  const isCode = looksLikeAccessCode(text);

  useEffect(() => {
    const q = searchText(text);
    if (q === filters.q) return;
    const timer = setTimeout(() => onChange(withFilters(filters, { q })), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, filters, onChange]);

  return (
    <div className="flex flex-col gap-1.5 md:min-w-64 md:flex-1">
      <Label htmlFor="ordenes-buscar">Buscar</Label>
      <div className="relative">
        <Search
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          aria-hidden
        />
        <Input
          id="ordenes-buscar"
          type="search"
          inputMode="search"
          autoComplete="off"
          spellCheck={false}
          placeholder="Referencia, correo o nombre"
          maxLength={SEARCH_MAX_LENGTH}
          className="pl-9"
          value={text}
          aria-describedby={isCode ? "ordenes-buscar-codigo" : undefined}
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      {isCode ? (
        <p id="ordenes-buscar-codigo" role="alert" className="text-sm">
          Eso parece un código de acceso: las órdenes no se buscan por código.{" "}
          <Link
            href={KEYS_PATH}
            className="inline-flex min-h-11 items-center font-medium underline underline-offset-4 hover:no-underline"
          >
            Búscalo en Alumnos
          </Link>
        </p>
      ) : null}
    </div>
  );
}

/**
 * Lo que se busca con el texto del campo. Un código no se busca: la lista vuelve a mostrar todo,
 * para no dejar resultados de la búsqueda anterior como si coincidieran con lo escrito.
 */
const searchText = (text: string) => (looksLikeAccessCode(text) ? "" : text.trim());

type FilterFieldsProps = OrderFiltersBarProps & { idPrefix: string };

function FilterFields({ filters, products, onChange, idPrefix }: FilterFieldsProps) {
  const id = useId();
  const statusId = `${idPrefix}-estado-${id}`;
  const productId = `${idPrefix}-producto-${id}`;
  const fromId = `${idPrefix}-desde-${id}`;
  const toId = `${idPrefix}-hasta-${id}`;
  // Un producto de la URL que no está en la lista (no cargó o se desactivó) sigue puesto: se ve.
  const unknownProduct =
    filters.productId && !products?.some((product) => product.id === filters.productId)
      ? filters.productId
      : null;

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={statusId}>Estado</Label>
        <Select
          value={filters.status ?? ALL}
          onValueChange={(value) =>
            onChange(
              withFilters(filters, { status: value === ALL ? null : (value as OrderStatus) }),
            )
          }
        >
          <SelectTrigger id={statusId} className="w-full md:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos</SelectItem>
            {ORDER_STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {ORDER_STATUS_LABEL[status]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={productId}>Producto</Label>
        <Select
          value={filters.productId ?? ALL}
          onValueChange={(value) =>
            onChange(withFilters(filters, { productId: value === ALL ? null : value }))
          }
        >
          <SelectTrigger id={productId} className="w-full md:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos</SelectItem>
            {unknownProduct ? (
              <SelectItem value={unknownProduct}>Producto de la URL</SelectItem>
            ) : null}
            {products?.map((product) => (
              <SelectItem key={product.id} value={product.id}>
                {product.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <DayField
        id={fromId}
        label="Desde"
        value={filters.from}
        onChange={(from) => onChange(withFilters(filters, { from }))}
      />
      <DayField
        id={toId}
        label="Hasta"
        value={filters.to}
        onChange={(to) => onChange(withFilters(filters, { to }))}
      />
    </>
  );
}

/** Un día de Colombia (`YYYY-MM-DD`) con el selector de fecha del navegador; vacío = sin límite. */
function DayField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string | null;
  onChange: (day: string | null) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="date"
        className="w-full md:w-40"
        value={value ?? ""}
        onChange={(event) => {
          const day = event.target.value;
          // Mientras se escribe a mano el campo queda a medias (vacío con `badInput`): solo cuenta
          // un día completo o borrarlo del todo.
          if (day === "" && !event.target.validity.badInput) onChange(null);
          else if (isDay(day)) onChange(day);
        }}
      />
    </div>
  );
}
