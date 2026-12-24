"use client";

import { Receipt, SearchX } from "lucide-react";

import { AdminScreen } from "@/features/admin/auth";
import { errorMessage } from "@/shared/lib/error-messages";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";

import {
  hasAnyFilter,
  isInvertedRange,
  NO_ORDER_FILTERS,
  type OrderFilters,
} from "../domain/order-filters";

import { OrderFiltersBar } from "./order-filters-bar";
import { OrdersTable } from "./orders-table";
import { useOrderFilters } from "./use-order-filters";
import { useOrderProducts, useOrders } from "./use-orders";

/**
 * /admin/ordenes (TF-59, HUF-25): las órdenes paginadas, con búsqueda y filtros por estado,
 * producto y fechas (días de Colombia). Los filtros viven en la URL.
 *
 * La pantalla no se desplaza (pedido de Alex): título y filtros quedan fijos y las órdenes van en un
 * cuadro que se desplaza solo, con la paginación fija debajo.
 */
export function OrdersList() {
  const [filters, setFilters] = useOrderFilters();
  const products = useOrderProducts();
  const orders = useOrders(filters);

  return (
    <AdminScreen className="gap-4 px-4 py-4 lg:gap-6 lg:px-8 lg:py-8">
      {/* En celular, el título ya está en la barra superior de AdminShell. */}
      <h1 className="font-display text-display-2 shrink-0 tracking-[0.01em] max-lg:sr-only">
        Ventas
      </h1>
      <OrderFiltersBar filters={filters} products={products.data} onChange={setFilters} />
      {products.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="text-danger">No pudimos cargar los productos para el filtro.</span>
          <Button variant="link" className="h-11 px-0" onClick={() => void products.refetch()}>
            Reintentar
          </Button>
        </div>
      ) : null}
      <section aria-label="Resultados" className="flex min-h-0 flex-1 flex-col">
        <Results query={orders} filters={filters} onFiltersChange={setFilters} />
      </section>
    </AdminScreen>
  );
}

type ResultsProps = {
  query: ReturnType<typeof useOrders>;
  filters: OrderFilters;
  onFiltersChange: (filters: OrderFilters) => void;
};

function Results({ query, filters, onFiltersChange }: ResultsProps) {
  const { data, isPending, isError, error, refetch, isPlaceholderData, isFetching } = query;

  if (isPending) return <ResultsSkeleton />;
  // Un error (también al volver a pedir) no deja ver como vigente una lista vieja.
  if (isError) {
    return isFetching ? (
      <ResultsSkeleton />
    ) : (
      <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
    );
  }

  if (data.items.length === 0) {
    // Lo vacío de la búsqueda anterior no se presenta como el resultado de los filtros nuevos.
    if (isPlaceholderData) return <ResultsSkeleton />;
    if (data.total > 0) {
      // La página de la URL ya no existe (p. ej. cambiaron los filtros en otra pestaña).
      return (
        <EmptyState
          icon={SearchX}
          title="Esta página ya no tiene órdenes"
          action={
            <Button variant="outline" onClick={() => onFiltersChange({ ...filters, page: 1 })}>
              Ir a la primera página
            </Button>
          }
        />
      );
    }
    if (hasAnyFilter(filters)) {
      return (
        <EmptyState
          icon={SearchX}
          title="Ninguna orden coincide"
          description={
            isInvertedRange(filters)
              ? "La fecha «Desde» es posterior a «Hasta»."
              : "Prueba con otra búsqueda o quita los filtros."
          }
          action={
            <Button variant="outline" onClick={() => onFiltersChange(NO_ORDER_FILTERS)}>
              Ver todas las órdenes
            </Button>
          }
        />
      );
    }
    return <EmptyState icon={Receipt} title="Todavía no hay órdenes" />;
  }

  return (
    <OrdersTable
      page={data}
      view={JSON.stringify(filters)}
      stale={isPlaceholderData}
      onPageChange={(page) => onFiltersChange({ ...filters, page })}
    />
  );
}

function ResultsSkeleton() {
  return (
    <div
      role="status"
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden"
      aria-busy
      aria-label="Cargando órdenes"
    >
      {Array.from({ length: 5 }, (_, index) => (
        <Skeleton key={index} className="h-24 w-full md:h-12" />
      ))}
    </div>
  );
}
