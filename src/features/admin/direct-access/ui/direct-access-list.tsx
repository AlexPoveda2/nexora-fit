"use client";

import { ChevronLeft, ChevronRight, MessageCircle, Search } from "lucide-react";
import { useCallback, useEffect, useId, useState } from "react";

import { errorMessage } from "@/shared/lib/error-messages";
import { lastMoment } from "@/shared/lib/access-end";
import { formatDate } from "@/shared/lib/format-date";
import { cn } from "@/shared/lib/utils";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/shared/ui/accordion";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { Skeleton } from "@/shared/ui/skeleton";

import {
  accessText,
  DIRECT_ACCESS_PAGE_SIZE,
  looksLikePublicId,
  NO_DIRECT_ACCESS_QUERY,
  pageCount,
  searchText,
  SEARCH_MAX_LENGTH,
  type ActiveFilter,
  type DirectAccessBuyer,
  type DirectAccessPage,
  type DirectAccessQuery,
} from "../domain/direct-access";

import { QuestionnaireDetails } from "./questionnaire-details";
import { useDirectAccessList } from "./use-direct-access-list";

const SEARCH_DELAY_MS = 300;

const ACTIVE_OPTIONS: { value: ActiveFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "active", label: "Vigentes" },
  { value: "expired", label: "Vencidos" },
];

/**
 * /admin/acceso-directo (TF-55, spec `DirectAccessList`): quién pagó el acceso directo, cuántos días
 * le quedan y su cuestionario desplegable. Se busca por el ID que el alumno manda en el WhatsApp.
 * La búsqueda no va a la URL: puede ser un nombre o un correo.
 */
export function DirectAccessList() {
  const [query, setQuery] = useState<DirectAccessQuery>(NO_DIRECT_ACCESS_QUERY);
  // «Ver todos» vuelve a montar los filtros vacíos (el buscador guarda lo escrito).
  const [filtersKey, setFiltersKey] = useState(0);
  const list = useDirectAccessList(query);
  const filtered = query.q !== "" || query.active !== "all";
  const showAll = () => {
    setQuery(NO_DIRECT_ACCESS_QUERY);
    setFiltersKey((key) => key + 1);
  };
  const goToPage = (page: number) => {
    setQuery((current) => ({ ...current, page }));
    // En el celular, «Siguiente» queda al final de 20 filas: la página nueva se lee desde arriba.
    window.scrollTo({ top: 0 });
  };
  // Estable: el buscador la usa en su efecto de espera.
  const changeFilters = useCallback(
    (changes: Partial<Omit<DirectAccessQuery, "page">>) =>
      setQuery((current) => ({ ...current, ...changes, page: 1 })),
    [],
  );

  return (
    <div className="flex flex-col gap-6 px-4 py-6 lg:px-8 lg:py-10">
      <div className="flex flex-col gap-2">
        {/* En celular, el título ya está en la barra superior de AdminShell. */}
        <h1 className="font-display text-display-2 tracking-[0.01em] max-lg:sr-only">
          Acceso directo
        </h1>
        <p className="text-muted-foreground max-w-prose text-sm">
          Quién pagó para escribirle a Sam y lo que respondió en el cuestionario. Busca por el ID
          que llega en el primer mensaje de WhatsApp.
        </p>
      </div>

      <Filters key={filtersKey} query={query} onChange={changeFilters} />

      {/* Un error (también al volver a pedir) no deja ver como vigente una lista vieja. */}
      {list.isError ? (
        <ErrorState message={errorMessage(list.error)} onRetry={() => void list.refetch()} />
      ) : list.data === undefined ? (
        <ListSkeleton />
      ) : list.data.items.length === 0 && list.data.total > 0 ? (
        // Una página que se quedó sin filas (p. ej. vencieron accesos mientras estaba abierta).
        <EmptyState
          icon={MessageCircle}
          title="Esta página ya no tiene compradores"
          action={
            <Button variant="outline" onClick={() => goToPage(1)}>
              Ir a la primera página
            </Button>
          }
        />
      ) : list.data.items.length === 0 ? (
        filtered ? (
          <EmptyState
            icon={MessageCircle}
            title="Nadie coincide con esa búsqueda"
            description={
              looksLikePublicId(query.q) ? "Revisa el ID: son 6 letras y números." : undefined
            }
            action={
              <Button variant="outline" onClick={showAll}>
                Ver todos
              </Button>
            }
          />
        ) : (
          <EmptyState icon={MessageCircle} title="Todavía nadie ha pagado el acceso directo" />
        )
      ) : (
        <BuyersList page={list.data} stale={list.isPlaceholderData} onPageChange={goToPage} />
      )}
    </div>
  );
}

function Filters({
  query,
  onChange,
}: {
  query: DirectAccessQuery;
  onChange: (changes: Partial<Omit<DirectAccessQuery, "page">>) => void;
}) {
  const id = useId();
  const [text, setText] = useState(query.q);
  useEffect(() => {
    const q = searchText(text);
    if (q === query.q) return;
    const timer = setTimeout(() => onChange({ q }), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, query.q, onChange]);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex flex-1 flex-col gap-2 sm:max-w-sm">
        <Label htmlFor={`${id}-q`}>Buscar</Label>
        <div className="relative">
          <Search
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden
          />
          <Input
            id={`${id}-q`}
            type="search"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="ID, nombre o correo"
            maxLength={SEARCH_MAX_LENGTH}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            className="pl-9"
          />
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:w-44">
        <Label htmlFor={`${id}-acceso`}>Acceso</Label>
        <Select
          value={query.active}
          onValueChange={(value) => onChange({ active: value as ActiveFilter })}
        >
          <SelectTrigger id={`${id}-acceso`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ACTIVE_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

function BuyersList({
  page,
  stale,
  onPageChange,
}: {
  page: DirectAccessPage;
  stale: boolean;
  onPageChange: (page: number) => void;
}) {
  return (
    <div className="flex flex-col gap-4" aria-busy={stale}>
      <div className={cn("transition-opacity", stale && "opacity-60")}>
        {/* Encabezado de columnas desde md: las filas son desplegables, no una tabla. */}
        <div
          aria-hidden
          className="text-muted-foreground hidden grid-cols-[6rem_1fr_11rem_10rem_1.5rem] gap-4 border-b px-4 pb-2 text-sm font-medium md:grid"
        >
          <span>ID</span>
          <span>Alumno</span>
          <span>Acceso</span>
          <span>Cuestionario</span>
        </div>
        <Accordion type="multiple" className="gap-3 md:gap-0">
          {page.items.map((buyer) => (
            <BuyerItem key={buyer.keyId} buyer={buyer} />
          ))}
        </Accordion>
      </div>
      <Pagination page={page} disabled={stale} onPageChange={onPageChange} />
    </div>
  );
}

function BuyerItem({ buyer }: { buyer: DirectAccessBuyer }) {
  // `expires_at` es exclusivo: el último día en que sirve, como en Alumnos.
  const expires = formatDate(lastMoment(buyer.expiresAt));
  return (
    <AccordionItem
      value={buyer.keyId}
      className="border-border rounded-lg border not-last:border-b md:rounded-none md:border-0 md:border-b"
    >
      <AccordionTrigger className="gap-2 px-3 py-3 hover:no-underline md:items-center md:gap-3 md:px-4">
        <span className="grid min-w-0 flex-1 grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1 md:grid-cols-[6rem_1fr_11rem_10rem] md:gap-4">
          <span className="font-mono text-sm">{buyer.publicId}</span>
          <span className="min-w-0 truncate font-medium">{buyer.name}</span>
          <span className="col-span-2 flex flex-wrap gap-1.5 md:contents">
            <span>
              <Badge
                variant={buyer.active ? (buyer.daysLeft <= 3 ? "warning" : "success") : "neutral"}
              >
                {accessText(buyer, expires)}
              </Badge>
            </span>
            <span>
              <Badge variant={buyer.questionnaire ? "outline" : "neutral"}>
                {buyer.questionnaire ? "Cuestionario enviado" : "Sin cuestionario"}
              </Badge>
            </span>
          </span>
        </span>
      </AccordionTrigger>
      <AccordionContent className="flex flex-col gap-4 px-3 pb-4 md:px-4">
        <div className="text-muted-foreground flex flex-col text-sm sm:flex-row sm:gap-2">
          <span className="[overflow-wrap:anywhere]">{buyer.email}</span>
          {buyer.whatsapp ? (
            <>
              <span aria-hidden className="max-sm:hidden">
                ·
              </span>
              <span>WhatsApp {buyer.whatsapp}</span>
            </>
          ) : null}
          <span aria-hidden className="max-sm:hidden">
            ·
          </span>
          <span>{buyer.active ? `Acceso hasta el ${expires}` : `Venció el ${expires}`}</span>
        </div>
        {buyer.questionnaire ? (
          <QuestionnaireDetails questionnaire={buyer.questionnaire} />
        ) : (
          <p>Todavía no envía el cuestionario.</p>
        )}
      </AccordionContent>
    </AccordionItem>
  );
}

/** Mientras llega otra página, los botones esperan: la que se ve es la anterior. */
function Pagination({
  page,
  disabled,
  onPageChange,
}: {
  page: DirectAccessPage;
  disabled: boolean;
  onPageChange: (page: number) => void;
}) {
  const pages = pageCount(page.total, page.pageSize || DIRECT_ACCESS_PAGE_SIZE);
  const from = (page.page - 1) * page.pageSize + 1;
  const to = from + page.items.length - 1;
  return (
    <nav aria-label="Páginas" className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-muted-foreground text-sm" aria-live="polite">
        {`${from}–${to} de ${page.total}`}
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

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy aria-label="Cargando la lista">
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-16 w-full" />
      ))}
    </div>
  );
}
