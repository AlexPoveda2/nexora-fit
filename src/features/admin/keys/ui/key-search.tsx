"use client";

import { ChevronLeft, ChevronRight, Search, SearchX, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { looksLikeAccessCode } from "@/features/access";
import { AdminScreen, useListScroll } from "@/features/admin/auth";
import { errorMessage } from "@/shared/lib/error-messages";
import { lastMoment } from "@/shared/lib/access-end";
import { formatDate } from "@/shared/lib/format-date";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Skeleton } from "@/shared/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table";

import type { KeySearchQuery } from "../application/ports";
import {
  KEY_SEARCH_MAX_LENGTH,
  KEYS_PAGE_SIZE,
  keyStatusText,
  pageCount,
  pageRange,
  type KeyPage,
  type KeySummary,
} from "../domain/key";

import { keyPath } from "./paths";
import { useKeySearch } from "./use-keys";

const SEARCH_DELAY_MS = 300;

/**
 * /admin/alumnos (TF-57, HUF-26): buscar un alumno por código de acceso, ID, correo o nombre.
 *
 * La búsqueda no va a la URL: puede ser un código, y de la URL pasaría al historial y a los logs
 * (contrato §10.7). Se busca siempre por `POST /admin/keys/search` y lo escrito solo vive mientras
 * se ve la página: no se recuerda al volver del detalle (un código a medio escribir o con un error
 * no se distingue de un nombre).
 *
 * La pantalla no se desplaza (pedido de Alex): el buscador queda fijo y solo la lista de alumnos,
 * en su cuadro, se desplaza.
 */
export function KeySearch() {
  const [query, setQuery] = useState<KeySearchQuery>({ q: "", page: 1 });
  const [text, setText] = useState("");
  const search = useKeySearch(query);

  useEffect(() => {
    const q = text.trim();
    if (q === query.q) return;
    const timer = setTimeout(() => setQuery({ q, page: 1 }), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, query.q]);

  return (
    <AdminScreen className="gap-4 px-4 py-4 lg:gap-6 lg:px-8 lg:py-8">
      {/* En celular, el título ya está en la barra superior de AdminShell. */}
      <h1 className="font-display text-display-2 shrink-0 tracking-[0.01em] max-lg:sr-only">
        Alumnos
      </h1>
      <div className="flex flex-col gap-1.5 md:max-w-xl">
        <Label htmlFor="alumnos-buscar">Buscar</Label>
        <div className="relative">
          <Search
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden
          />
          {/* Sin autocompletar: el navegador no guarda un código escrito aquí. */}
          <Input
            id="alumnos-buscar"
            type="search"
            inputMode="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="Código, ID, correo o nombre"
            maxLength={KEY_SEARCH_MAX_LENGTH}
            className="pl-9"
            value={text}
            onChange={(event) => setText(event.target.value)}
            aria-describedby="alumnos-buscar-ayuda"
          />
        </div>
        <p id="alumnos-buscar-ayuda" className="text-muted-foreground text-sm">
          El código de acceso se busca completo, con o sin guiones.
        </p>
      </div>
      <section aria-label="Resultados" className="flex min-h-0 flex-1 flex-col">
        <Results
          search={search}
          query={query}
          onPageChange={(page) => setQuery({ ...query, page })}
          onClear={() => {
            setText("");
            setQuery({ q: "", page: 1 });
          }}
        />
      </section>
    </AdminScreen>
  );
}

type ResultsProps = {
  search: ReturnType<typeof useKeySearch>;
  query: KeySearchQuery;
  onPageChange: (page: number) => void;
  onClear: () => void;
};

function Results({ search, query, onPageChange, onClear }: ResultsProps) {
  const { data, isPending, isError, error, refetch, isPlaceholderData, isFetching } = search;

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
    // Lo vacío de la búsqueda anterior no se presenta como el resultado de la nueva.
    if (isPlaceholderData) return <ResultsSkeleton />;
    if (data.total > 0) {
      return (
        <EmptyState
          icon={SearchX}
          title="Esta página ya no tiene alumnos"
          action={
            <Button variant="outline" onClick={() => onPageChange(1)}>
              Ir a la primera página
            </Button>
          }
        />
      );
    }
    if (query.q !== "") {
      const isCode = looksLikeAccessCode(query.q);
      return (
        <EmptyState
          icon={SearchX}
          title={isCode ? "Ningún alumno tiene ese código" : "Ningún alumno coincide"}
          description={
            isCode
              ? "Revisa que esté bien escrito o busca por correo o nombre."
              : "Prueba con el correo, el ID o el código de acceso."
          }
          action={
            <Button variant="outline" onClick={onClear}>
              Ver todos los alumnos
            </Button>
          }
        />
      );
    }
    return <EmptyState icon={Users} title="Todavía no hay alumnos" />;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {data.byCode && !isPlaceholderData ? (
        <p role="status" className="text-sm font-medium">
          Es el alumno de ese código de acceso.
        </p>
      ) : null}
      <KeysTable
        page={data}
        view={`${query.q}|${query.page}`}
        stale={isPlaceholderData}
        onPageChange={onPageChange}
      />
    </div>
  );
}

function StatusBadge({ keySummary }: { keySummary: KeySummary }) {
  return (
    <Badge variant={keySummary.active ? "success" : "neutral"}>{keyStatusText(keySummary)}</Badge>
  );
}

// `expires_at` es exclusivo (termina a medianoche): se muestra el último día en que sirve.
const untilText = (key: KeySummary) =>
  key.expiresAt ? formatDate(lastMoment(key.expiresAt)) : "—";

/**
 * Spec `KeySearch` (listas del panel): tabla desde `md` y filas en celular; cada alumno lleva a su
 * detalle. La lista va en un cuadro que se desplaza solo (encabezado de la tabla fijo) y la
 * paginación queda debajo. Otra búsqueda o página se lee desde arriba; al volver del detalle a la
 * misma vista, el cuadro queda donde estaba.
 */
function KeysTable({
  page,
  view,
  stale,
  onPageChange,
}: {
  page: KeyPage;
  /** Búsqueda y página (ver `useListScroll`). */
  view: string;
  stale: boolean;
  onPageChange: (page: number) => void;
}) {
  const box = useListScroll(view);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3" aria-busy={stale}>
      <div className={cn("flex min-h-0 flex-1 flex-col transition-opacity", stale && "opacity-60")}>
        <ul
          ref={box}
          className="divide-border min-h-0 flex-1 divide-y overflow-y-auto overscroll-contain rounded-lg border md:hidden"
          aria-label="Alumnos"
        >
          {page.items.map((key) => (
            <li key={key.id}>
              <Link
                href={keyPath(key.id)}
                className="hover:bg-muted/50 flex flex-col gap-1 p-4 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 font-medium break-words">{key.name}</p>
                  <StatusBadge keySummary={key} />
                </div>
                <p className="text-muted-foreground text-sm [overflow-wrap:anywhere]">
                  {key.email}
                </p>
                <p className="text-muted-foreground text-sm">
                  ID <span className="font-mono">{key.publicId}</span>
                  {key.expiresAt ? ` · Hasta el ${untilText(key)}` : null}
                </p>
              </Link>
            </li>
          ))}
        </ul>

        <Table
          containerRef={box}
          containerClassName="hidden min-h-0 flex-1 overflow-auto overscroll-contain rounded-lg border md:block"
        >
          <TableHeader className="sticky top-0 z-10">
            <TableRow>
              <TableHead>Alumno</TableHead>
              <TableHead>Correo</TableHead>
              <TableHead>ID</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Acceso hasta</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.items.map((key) => (
              <TableRow key={key.id}>
                <TableCell className="max-w-56 py-0">
                  {/* 44 px de alto: en tableta también se toca con el dedo. */}
                  <Link
                    href={keyPath(key.id)}
                    className="flex min-h-11 items-center font-medium underline-offset-4 hover:underline focus-visible:underline"
                  >
                    <span className="truncate">{key.name}</span>
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground max-w-64 truncate" title={key.email}>
                  {key.email}
                </TableCell>
                <TableCell className="font-mono">{key.publicId}</TableCell>
                <TableCell>
                  <StatusBadge keySummary={key} />
                </TableCell>
                <TableCell className="text-muted-foreground whitespace-nowrap">
                  {untilText(key)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Pagination page={page} disabled={stale} onPageChange={onPageChange} />
    </div>
  );
}

/** Mientras llega otra página, los botones esperan: la que se ve es la anterior. */
function Pagination({
  page,
  disabled,
  onPageChange,
}: {
  page: KeyPage;
  disabled: boolean;
  onPageChange: (page: number) => void;
}) {
  const pages = pageCount(page.total, page.pageSize || KEYS_PAGE_SIZE);
  const range = pageRange(page.page, page.pageSize, page.items.length, page.total);
  return (
    <nav aria-label="Páginas" className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-muted-foreground text-sm" aria-live="polite">
        {range ? `${range.from}–${range.to} de ${range.total}` : null}
      </p>
      {pages > 1 ? (
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={disabled || page.page <= 1}
            onClick={() => onPageChange(page.page - 1)}
          >
            <ChevronLeft aria-hidden />
            Anterior
          </Button>
          <Button
            variant="outline"
            disabled={disabled || page.page >= pages}
            onClick={() => onPageChange(page.page + 1)}
          >
            Siguiente
            <ChevronRight aria-hidden />
          </Button>
        </div>
      ) : null}
    </nav>
  );
}

function ResultsSkeleton() {
  return (
    <div
      role="status"
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden"
      aria-busy
      aria-label="Cargando alumnos"
    >
      {Array.from({ length: 5 }, (_, index) => (
        <Skeleton key={index} className="h-24 w-full md:h-12" />
      ))}
    </div>
  );
}
