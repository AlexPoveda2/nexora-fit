"use client";

import { Search, SlidersHorizontal } from "lucide-react";
import { useEffect, useId, useState } from "react";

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

import { VIDEO_STATUS_BADGE, VIDEO_STATUSES, type Sport, type VideoStatus } from "../domain/video";
import {
  activeFilterCount,
  SEARCH_MAX_LENGTH,
  withFilters,
  type VideoFilters,
} from "../domain/video-filters";

// Radix Select no admite "" como valor de una opción: «Todos» usa este.
const ALL = "all";
const SEARCH_DELAY_MS = 300;

type VideoFiltersBarProps = {
  filters: VideoFilters;
  sports: readonly Sport[] | undefined;
  onChange: (filters: VideoFilters) => void;
};

/**
 * Búsqueda por ID o título y filtros por deporte, categoría y estado (TF-32). Desde `md`, todo en
 * una fila; en celular, la búsqueda y el botón «Filtros (n)», que abre los filtros en un `Sheet`
 * (UX.md, tablas en el celular).
 */
export function VideoFiltersBar({ filters, sports, onChange }: VideoFiltersBarProps) {
  const count = activeFilterCount(filters);

  return (
    <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
      <SearchField filters={filters} onChange={onChange} />

      <div className="hidden gap-3 md:flex md:flex-wrap md:items-end">
        <FilterFields filters={filters} sports={sports} onChange={onChange} idPrefix="fila" />
        {count > 0 ? (
          <Button variant="ghost" onClick={() => onChange(withFilters(filters, clearedFilters))}>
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
            <FilterFields filters={filters} sports={sports} onChange={onChange} idPrefix="hoja" />
          </div>
          <SheetFooter className="flex-row gap-3">
            <Button
              variant="outline"
              className="flex-1"
              disabled={count === 0}
              onClick={() => onChange(withFilters(filters, clearedFilters))}
            >
              Quitar filtros
            </Button>
            <SheetClose asChild>
              <Button className="flex-1">Ver videos</Button>
            </SheetClose>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}

const clearedFilters = { sport: null, category: null, status: null } as const;

/**
 * La búsqueda espera a que se deje de escribir para no pedir una página por letra. Si los filtros
 * cambian por fuera (p. ej. «Quitar filtros»), el campo se pone al día.
 */
function SearchField({ filters, onChange }: Omit<VideoFiltersBarProps, "sports">) {
  const [text, setText] = useState(filters.q);
  const [synced, setSynced] = useState(filters.q);
  if (filters.q !== synced) {
    setSynced(filters.q);
    // Lo que se acaba de buscar desde este campo no lo pisa (se perdería el espacio del final).
    if (filters.q !== text.trim()) setText(filters.q);
  }

  useEffect(() => {
    const q = text.trim();
    if (q === filters.q) return;
    const timer = setTimeout(() => onChange(withFilters(filters, { q })), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, filters, onChange]);

  return (
    <div className="flex flex-col gap-1.5 md:min-w-64 md:flex-1">
      <Label htmlFor="videos-buscar">Buscar</Label>
      <div className="relative">
        <Search
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          aria-hidden
        />
        <Input
          id="videos-buscar"
          type="search"
          inputMode="search"
          autoComplete="off"
          placeholder="ID o título"
          maxLength={SEARCH_MAX_LENGTH}
          className="pl-9"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </div>
    </div>
  );
}

type FilterFieldsProps = VideoFiltersBarProps & { idPrefix: string };

function FilterFields({ filters, sports, onChange, idPrefix }: FilterFieldsProps) {
  const id = useId();
  const sportId = `${idPrefix}-deporte-${id}`;
  const categoryId = `${idPrefix}-categoria-${id}`;
  const statusId = `${idPrefix}-estado-${id}`;
  const categories = sports?.find((sport) => sport.code === filters.sport)?.categories ?? [];
  // Un deporte o categoría de la URL que no está en la lista (no cargó, o la categoría ya no
  // existe) se muestra con su código: el filtro sigue puesto y tiene que verse.
  const unknownSport =
    filters.sport && !sports?.some((sport) => sport.code === filters.sport) ? filters.sport : null;
  const unknownCategory =
    filters.category && !categories.some((category) => category.code === filters.category)
      ? filters.category
      : null;

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={sportId}>Deporte</Label>
        <Select
          value={filters.sport ?? ALL}
          onValueChange={(value) =>
            onChange(withFilters(filters, { sport: value === ALL ? null : value }))
          }
        >
          <SelectTrigger id={sportId} className="w-full md:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos</SelectItem>
            {unknownSport ? <SelectItem value={unknownSport}>{unknownSport}</SelectItem> : null}
            {sports?.map((sport) => (
              <SelectItem key={sport.code} value={sport.code}>
                {sport.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={categoryId}>Categoría</Label>
        <Select
          value={filters.category ?? ALL}
          disabled={!filters.sport || (categories.length === 0 && !unknownCategory)}
          onValueChange={(value) =>
            onChange(withFilters(filters, { category: value === ALL ? null : value }))
          }
        >
          <SelectTrigger
            id={categoryId}
            className="w-full md:w-44"
            aria-describedby={filters.sport ? undefined : `${categoryId}-ayuda`}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todas</SelectItem>
            {unknownCategory ? (
              <SelectItem value={unknownCategory}>{unknownCategory}</SelectItem>
            ) : null}
            {categories.map((category) => (
              <SelectItem key={category.id} value={category.code}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {filters.sport ? null : (
          <p id={`${categoryId}-ayuda`} className="sr-only">
            Elige primero un deporte.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={statusId}>Estado</Label>
        <Select
          value={filters.status ?? ALL}
          onValueChange={(value) =>
            onChange(
              withFilters(filters, { status: value === ALL ? null : (value as VideoStatus) }),
            )
          }
        >
          <SelectTrigger id={statusId} className="w-full md:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos</SelectItem>
            {VIDEO_STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {VIDEO_STATUS_BADGE[status].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}
