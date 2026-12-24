"use client";

import { MousePointerClick, Search, SearchX, Users } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { looksLikeAccessCode } from "@/features/access";

import { AdminScreen, useListScroll } from "@/features/admin/auth";
import { accessText, useDirectAccessBuyers } from "@/features/admin/direct-access";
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

import { KEY_SEARCH_MAX_LENGTH, keyStatusText } from "../domain/key";

import { Avatar } from "./detail-card";
import { StudentAccessPanel } from "./student-access-panel";
import { useKeyDirectory } from "./use-keys";

const SEARCH_DELAY_MS = 300;

/** Todos los alumnos, o solo los que pagaron el acceso directo. */
export type StudentScope = "all" | "direct";

const SCOPES: { value: StudentScope; label: string }[] = [
  { value: "all", label: "Todos los alumnos" },
  { value: "direct", label: "Con acceso directo" },
];

type Tone = "success" | "warning" | "neutral";

/** Una fila de la lista, venga del buscador de alumnos o de la lista del acceso directo. */
type StudentRow = {
  id: string;
  name: string;
  publicId: string;
  email: string;
  status: { label: string; tone: Tone };
  /** Solo con acceso directo: si ya envió el cuestionario. */
  questionnaire?: boolean;
};

/**
 * /admin/acceso-directo (pedido de Alex, issue #213): todos los alumnos a la izquierda, filtrados
 * mientras se escribe, y al elegir uno, sus accesos a la derecha. «Con acceso directo» deja solo a
 * quien pagó para escribirle a Sam (con los días que le quedan y si envió el cuestionario).
 *
 * La pantalla no se desplaza: el buscador queda fijo y solo la lista (y el detalle, si es largo)
 * se desplazan en su cuadro. En celular se ve una cosa a la vez: la lista o el alumno, con
 * «Volver a la lista». La búsqueda no va a la URL: puede ser un código de acceso.
 */
export function StudentAccessView() {
  const id = useId();
  const [scope, setScope] = useState<StudentScope>("all");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  // En celular la lista se oculta al elegir: el foco pasa al nombre del alumno cuando carga.
  const [focusDetail, setFocusDetail] = useState(false);

  useEffect(() => {
    // El ID llega por WhatsApp y a veces se pega con «#»: se quita.
    const next = text.trim().replace(/^#\s*/, "");
    if (next === q) return;
    const timer = setTimeout(() => setQ(next), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, q]);

  const select = (studentId: string) => {
    setSelected(studentId);
    setFocusDetail(!isWide());
  };
  const back = () => {
    const current = selected;
    setSelected(null);
    requestAnimationFrame(() => document.getElementById(rowId(id, current))?.focus());
  };

  return (
    <AdminScreen className="gap-4 px-4 py-4 lg:gap-6 lg:px-8 lg:py-8">
      <div className={cn("flex shrink-0 flex-col gap-1", selected && "max-lg:hidden")}>
        {/* En celular, el título ya está en la barra superior de AdminShell. */}
        <h1 className="font-display text-display-2 tracking-[0.01em] max-lg:sr-only">
          Acceso directo
        </h1>
        <p className="text-muted-foreground max-w-prose text-sm">
          Busca al alumno que te escribe (por el ID del WhatsApp, el nombre o el correo) y mira sus
          accesos.
        </p>
      </div>

      <div className="grid min-h-0 flex-1 gap-6 lg:grid-cols-[22rem_minmax(0,1fr)] xl:grid-cols-[26rem_minmax(0,1fr)]">
        <section
          aria-label="Alumnos"
          className={cn("flex min-h-0 flex-col gap-3", selected && "max-lg:hidden")}
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-buscar`}>Buscar</Label>
            <div className="relative">
              <Search
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                aria-hidden
              />
              {/* Sin autocompletar: el navegador no guarda un código escrito aquí. */}
              <Input
                id={`${id}-buscar`}
                type="search"
                inputMode="search"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                enterKeyHint="search"
                placeholder="ID, nombre, correo o código"
                maxLength={KEY_SEARCH_MAX_LENGTH}
                className="pl-9"
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
            </div>
          </div>
          <div role="group" aria-label="Qué alumnos ver" className="bg-muted flex rounded-lg p-1">
            {SCOPES.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={scope === option.value}
                onClick={() => setScope(option.value)}
                className={cn(
                  "focus-visible:ring-ring/50 min-h-11 flex-1 rounded-md px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px]",
                  scope === option.value
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          {scope === "all" ? (
            <AllStudents
              listId={id}
              q={q}
              selected={selected}
              onSelect={select}
              onClear={() => setText("")}
            />
          ) : (
            <DirectBuyers
              listId={id}
              q={q}
              selected={selected}
              onSelect={select}
              onClear={() => setText("")}
              onSearchAll={() => setScope("all")}
            />
          )}
        </section>

        <section
          aria-label="Accesos del alumno"
          className={cn(
            "min-h-0 overflow-y-auto overscroll-contain",
            selected ? "" : "max-lg:hidden",
          )}
        >
          {selected ? (
            // Otro alumno es otro detalle: la hora y lo abierto no pasan de uno a otro.
            <StudentAccessPanel
              key={selected}
              id={selected}
              focusOnLoad={focusDetail}
              onBack={back}
            />
          ) : (
            <EmptyState
              icon={MousePointerClick}
              title="Elige un alumno"
              description="Sus accesos y su cuestionario aparecen aquí."
            />
          )}
        </section>
      </div>
    </AdminScreen>
  );
}

const isWide = () => window.matchMedia?.("(min-width: 64rem)").matches ?? false;

const rowId = (listId: string, studentId: string | null) => `${listId}-alumno-${studentId}`;

/**
 * La vista de la lista para recordar dónde quedó el cuadro (`useListScroll`, en memoria de la
 * pestaña). Lo escrito puede ser un código de acceso: se guarda solo un resumen que no lo revela.
 */
function scrollView(scope: StudentScope, q: string): string {
  let hash = 5381;
  for (const char of q) hash = ((hash * 33) ^ char.charCodeAt(0)) >>> 0;
  return `${scope}|${q === "" ? "" : hash.toString(36)}`;
}

/** Lo que llega de varias páginas, sin repetir a nadie (si la lista cambió entre una y otra). */
function uniqueRows(rows: StudentRow[] | undefined): StudentRow[] | undefined {
  const seen = new Set<string>();
  return rows?.filter((row) => !seen.has(row.id) && Boolean(seen.add(row.id)));
}

/** El tope de `GET /admin/direct-access` para `q`. */
const DIRECT_SEARCH_MAX_LENGTH = 120;

type ListProps = {
  listId: string;
  q: string;
  selected: string | null;
  onSelect: (id: string) => void;
  onClear: () => void;
};

function AllStudents(props: ListProps) {
  const directory = useKeyDirectory(props.q);
  const pages = directory.data?.pages;
  const rows: StudentRow[] | undefined = pages?.flatMap((page) =>
    page.items.map((key) => ({
      id: key.id,
      name: key.name,
      publicId: key.publicId,
      email: key.email,
      status: { label: keyStatusText(key), tone: key.active ? "success" : "neutral" },
    })),
  );
  return (
    <StudentList
      {...props}
      view={scrollView("all", props.q)}
      query={directory}
      rows={uniqueRows(rows)}
      total={pages?.at(-1)?.total ?? 0}
      emptyTitle="Todavía no hay alumnos"
    />
  );
}

/**
 * La lista del acceso directo se pide por `GET` (el texto va en la URL): un código de acceso no se
 * manda ahí, se busca en «Todos los alumnos» (que va por `POST`).
 */
function DirectBuyers({ onSearchAll, ...props }: ListProps & { onSearchAll: () => void }) {
  if (looksLikeAccessCode(props.q)) {
    return (
      <EmptyState
        icon={SearchX}
        title="Un código de acceso se busca en «Todos los alumnos»"
        action={
          <Button variant="outline" onClick={onSearchAll}>
            Buscar en todos los alumnos
          </Button>
        }
      />
    );
  }
  return <DirectBuyersList {...props} />;
}

function DirectBuyersList(props: ListProps) {
  const buyers = useDirectAccessBuyers(props.q.slice(0, DIRECT_SEARCH_MAX_LENGTH));
  const pages = buyers.data?.pages;
  const rows: StudentRow[] | undefined = pages?.flatMap((page) =>
    page.items.map((buyer) => ({
      id: buyer.keyId,
      name: buyer.name,
      publicId: buyer.publicId,
      email: buyer.email,
      // `expires_at` es exclusivo: el último día en que sirve, como en Alumnos.
      status: {
        label: accessText(buyer, formatDate(lastMoment(buyer.expiresAt))),
        tone: buyer.active ? (buyer.daysLeft <= 3 ? "warning" : "success") : "neutral",
      },
      questionnaire: buyer.questionnaire !== null,
    })),
  );
  return (
    <StudentList
      {...props}
      view={scrollView("direct", props.q)}
      query={buyers}
      rows={uniqueRows(rows)}
      total={pages?.at(-1)?.total ?? 0}
      emptyTitle="Todavía nadie ha pagado el acceso directo"
    />
  );
}

type ListQuery = {
  isPending: boolean;
  isError: boolean;
  isFetchNextPageError: boolean;
  error: unknown;
  isFetching: boolean;
  isPlaceholderData: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  refetch: () => unknown;
  fetchNextPage: () => unknown;
};

function StudentList({
  listId,
  q,
  view,
  query,
  rows,
  total,
  emptyTitle,
  selected,
  onSelect,
  onClear,
}: ListProps & {
  view: string;
  query: ListQuery;
  rows: StudentRow[] | undefined;
  total: number;
  emptyTitle: string;
}) {
  const scrollRef = useListScroll(view);

  if (query.isPending) return <ListSkeleton />;
  // Un error (también al volver a pedir) no deja ver como vigente una lista vieja. Solo si falla
  // «Cargar más» se sigue viendo lo que ya estaba, con el aviso abajo.
  if (query.isError && !query.isFetchNextPageError) {
    return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }
  if (rows === undefined || rows.length === 0) {
    // Lo vacío de la búsqueda anterior no se presenta como el resultado de la nueva.
    if (query.isPlaceholderData) return <ListSkeleton />;
    return q !== "" ? (
      <EmptyState
        icon={SearchX}
        title="Nadie coincide con esa búsqueda"
        description="Prueba con el ID que llega en el WhatsApp, el correo o el nombre."
        action={
          <Button variant="outline" onClick={onClear}>
            Borrar la búsqueda
          </Button>
        }
      />
    ) : (
      <EmptyState icon={Users} title={emptyTitle} />
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div
        ref={scrollRef}
        className={cn(
          "min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-lg border transition-opacity",
          query.isPlaceholderData && "opacity-60",
        )}
        aria-busy={query.isPlaceholderData}
      >
        <ul className="divide-border divide-y">
          {rows.map((row) => (
            <li key={row.id}>
              <StudentButton
                id={rowId(listId, row.id)}
                row={row}
                current={row.id === selected}
                onSelect={() => onSelect(row.id)}
              />
            </li>
          ))}
        </ul>
        {query.hasNextPage ? (
          <div className="border-t p-3">
            <Button
              variant="outline"
              className="w-full"
              disabled={query.isFetchingNextPage || query.isPlaceholderData}
              onClick={() => void query.fetchNextPage()}
            >
              {query.isFetchingNextPage ? "Cargando…" : "Cargar más"}
            </Button>
          </div>
        ) : null}
      </div>
      {query.isFetchNextPageError ? (
        <p role="alert" className="text-danger text-sm">
          No pudimos traer más alumnos. {errorMessage(query.error)}
        </p>
      ) : null}
      <p className="text-muted-foreground text-sm" aria-live="polite">
        {rows.length === total
          ? total === 1
            ? "1 alumno"
            : `${total} alumnos`
          : `${rows.length} de ${total} alumnos`}
      </p>
    </div>
  );
}

function StudentButton({
  id,
  row,
  current,
  onSelect,
}: {
  id: string;
  row: StudentRow;
  current: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      id={id}
      type="button"
      aria-current={current ? "true" : undefined}
      onClick={onSelect}
      className={cn(
        "focus-visible:ring-ring/50 flex w-full items-center gap-3 px-3 py-3 text-left transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-inset",
        current ? "bg-muted shadow-[inset_3px_0_0_var(--primary)]" : "hover:bg-muted/50",
      )}
    >
      <Avatar
        name={row.name}
        muted
        className={cn("size-10 text-base", current && "bg-background")}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate font-medium">{row.name}</span>
        <span className="text-muted-foreground truncate text-sm">
          <span className="font-mono">{row.publicId}</span> · {row.email}
        </span>
        <span className="flex flex-wrap gap-1.5 pt-0.5">
          <Badge variant={row.status.tone}>{row.status.label}</Badge>
          {row.questionnaire === false ? <Badge variant="neutral">Sin cuestionario</Badge> : null}
        </span>
      </span>
    </button>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-busy aria-label="Cargando la lista">
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-16 w-full rounded-lg" />
      ))}
    </div>
  );
}
