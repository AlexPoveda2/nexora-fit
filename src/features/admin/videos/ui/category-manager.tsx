"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ChevronLeft,
  ChevronRight,
  GalleryHorizontal,
  LayoutGrid,
  LoaderCircle,
  Pencil,
  Plus,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "@/shared/lib/zod";

import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { Button } from "@/shared/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog";
import { ErrorState } from "@/shared/ui/error-state";
import { FieldError } from "@/shared/ui/field-error";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Skeleton } from "@/shared/ui/skeleton";

import {
  CATEGORY_NAME_MAX,
  CATEGORY_POSITION_MAX,
  isCategoryCode,
  isCategoryPosition,
} from "../domain/category";
import type { Category, Sport } from "../domain/video";

import { BackLink } from "./back-link";
import { VIDEOS_PATH } from "./paths";
import { useCreateCategory, useUpdateCategory } from "./use-video-mutations";
import { useSports } from "./use-videos";

const POSITION_INVALID = `El orden es un número entero de 0 a ${CATEGORY_POSITION_MAX}.`;

const schema = z.object({
  code: z.string(),
  name: z
    .string()
    .trim()
    .min(1, "Escribe el nombre.")
    .max(CATEGORY_NAME_MAX, `El nombre admite hasta ${CATEGORY_NAME_MAX} caracteres.`),
  position: z
    .string()
    .trim()
    .refine((raw) => raw === "" || (/^\d+$/.test(raw) && isCategoryPosition(Number(raw))), {
      message: POSITION_INVALID,
    }),
});

type CategoryValues = z.infer<typeof schema>;

/** Qué se edita: una categoría nueva de un deporte o una que ya existe. */
type Editing = { kind: "new"; sport: Sport } | { kind: "edit"; sport: Sport; category: Category };

/**
 * /admin/videos/categorias (TF-33): las categorías de video de cada deporte, en su orden. El código
 * entra en el ID de cada video (`BOX-GOL-001`), así que solo se elige al crearla; el nombre y el
 * orden se pueden cambiar.
 *
 * Un cuadro por deporte, en dos vistas (pedido de Alex: «implementa ambas»): «Cuadrícula», de a dos
 * por fila desde `md`, y «Carrusel», una fila que se recorre de lado a lado (con el dedo o con
 * «Anterior» y «Siguiente»). La vista elegida se recuerda en el navegador.
 */
export function CategoryManager() {
  const sports = useSports();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [view, setView] = useCategoryView();

  const cards = sports.data?.map((sport) => (
    <SportCard
      key={sport.code}
      sport={sport}
      onNew={() => setEditing({ kind: "new", sport })}
      onEdit={(category) => setEditing({ kind: "edit", sport, category })}
    />
  ));

  return (
    <div className="flex flex-col gap-4 px-4 py-6 lg:px-8 lg:py-10">
      <BackLink href={VIDEOS_PATH}>Videos</BackLink>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-display-2 tracking-[0.01em]">Categorías</h1>
          <p className="text-muted-foreground max-w-xl text-sm">
            Agrupan los videos de cada deporte y dan la parte del medio del ID (GOL en BOX-GOL-001).
          </p>
        </div>
        <ViewToggle view={view} onChange={setView} />
      </div>

      {sports.isPending ? (
        <div className="grid gap-6 md:grid-cols-2" aria-busy aria-label="Cargando categorías">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-56 w-full" />
          ))}
        </div>
      ) : sports.isError ? (
        <ErrorState message={errorMessage(sports.error)} onRetry={() => void sports.refetch()} />
      ) : view === "carrusel" ? (
        <SportsCarousel>{cards}</SportsCarousel>
      ) : (
        <div className="grid items-start gap-6 md:grid-cols-2">{cards}</div>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          {editing ? (
            <CategoryForm
              // Un formulario nuevo por cada categoría que se abre.
              key={editing.kind === "edit" ? editing.category.id : `nueva-${editing.sport.code}`}
              editing={editing}
              onDone={() => setEditing(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

type CategoryView = "cuadricula" | "carrusel";

const VIEW_STORAGE_KEY = "nxf:admin:categorias-vista";

const subscribeToStorage = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};

const readStoredView = (): string | null => {
  try {
    return window.localStorage.getItem(VIEW_STORAGE_KEY);
  } catch {
    // Sin almacenamiento (modo privado estricto): siempre la cuadrícula.
    return null;
  }
};

/** La vista elegida, recordada en este navegador. En el servidor y la primera vez, la cuadrícula. */
function useCategoryView(): [CategoryView, (view: CategoryView) => void] {
  const stored = useSyncExternalStore(subscribeToStorage, readStoredView, () => null);
  const [chosen, setChosen] = useState<CategoryView | null>(null);
  const view = chosen ?? (stored === "carrusel" ? "carrusel" : "cuadricula");
  const choose = (next: CategoryView) => {
    setChosen(next);
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, next);
    } catch {
      // No se recuerda, pero la vista cambia igual.
    }
  };
  return [view, choose];
}

const VIEW_OPTIONS: readonly { value: CategoryView; label: string; icon: typeof LayoutGrid }[] = [
  { value: "cuadricula", label: "Cuadrícula", icon: LayoutGrid },
  { value: "carrusel", label: "Carrusel", icon: GalleryHorizontal },
];

/** Selector de vista: dos botones con `aria-pressed` (no son pestañas: el contenido es el mismo). */
function ViewToggle({
  view,
  onChange,
}: {
  view: CategoryView;
  onChange: (view: CategoryView) => void;
}) {
  return (
    <div role="group" aria-label="Vista" className="bg-muted flex gap-1 rounded-lg p-1">
      {VIEW_OPTIONS.map(({ value, label, icon: Icon }) => (
        <Button
          key={value}
          type="button"
          size="sm"
          variant={view === value ? "default" : "ghost"}
          aria-pressed={view === value}
          className="h-11 flex-1 sm:flex-none"
          onClick={() => onChange(value)}
        >
          <Icon aria-hidden />
          {label}
        </Button>
      ))}
    </div>
  );
}

/**
 * Los cuadros en una fila que se desplaza de lado a lado, con *scroll snap*. «Anterior» y
 * «Siguiente» avanzan un cuadro y se apagan en los extremos; con `prefers-reduced-motion`, sin
 * animación.
 */
function SportsCarousel({ children }: { children: ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const id = useId();

  const updateEdges = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    // 1 px de tolerancia: el desplazamiento puede quedar en fracciones de píxel.
    setEdges({
      start: el.scrollLeft <= 1,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1,
    });
  }, []);

  useEffect(() => {
    updateEdges();
    const el = scroller.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateEdges);
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateEdges]);

  const move = (direction: 1 | -1) => {
    const el = scroller.current;
    const card = el?.firstElementChild;
    if (!el || !(card instanceof HTMLElement)) return;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({
      left: direction * (card.offsetWidth + gap),
      behavior: reduce ? "auto" : "smooth",
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        id={id}
        ref={scroller}
        onScroll={updateEdges}
        className="-mx-4 flex snap-x snap-mandatory scroll-px-4 items-start gap-4 overflow-x-auto px-4 pb-2 lg:mx-0 lg:scroll-px-0 lg:px-0 [&>*]:w-[88%] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-96"
      >
        {children}
      </div>
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Deporte anterior"
          aria-controls={id}
          disabled={edges.start}
          onClick={() => move(-1)}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Deporte siguiente"
          aria-controls={id}
          disabled={edges.end}
          onClick={() => move(1)}
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>
    </div>
  );
}

/** El cuadro de un deporte: su código en rojo, cuántas categorías tiene, «Nueva» y la lista. */
function SportCard({
  sport,
  onNew,
  onEdit,
}: {
  sport: Sport;
  onNew: () => void;
  onEdit: (category: Category) => void;
}) {
  const count = sport.categories.length;
  return (
    <section
      aria-labelledby={`deporte-${sport.code}`}
      className="bg-card flex flex-col overflow-hidden rounded-lg border"
    >
      <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          {/* Blanco sobre `cta`: 5,3:1. */}
          <span className="bg-cta text-cta-foreground rounded-md px-2 py-1 font-mono text-sm font-semibold">
            {sport.code}
          </span>
          <div className="flex min-w-0 flex-col">
            <h2 id={`deporte-${sport.code}`} className="truncate text-lg font-semibold">
              {sport.name}
            </h2>
            <p className="text-muted-foreground text-sm whitespace-nowrap">
              {count === 1 ? "1 categoría" : `${count} categorías`}
            </p>
          </div>
        </div>
        <Button variant="outline" onClick={onNew} aria-label={`Nueva categoría de ${sport.name}`}>
          <Plus aria-hidden />
          Nueva
        </Button>
      </div>
      {count === 0 ? (
        <p className="text-muted-foreground px-4 py-6 text-sm">Todavía no tiene categorías.</p>
      ) : (
        <ul className="divide-border divide-y">
          {sport.categories.map((category) => (
            <li key={category.id} className="flex items-center gap-3 py-1 pr-1 pl-4">
              <span className="bg-muted rounded-sm px-1.5 py-0.5 font-mono text-sm">
                {category.code}
              </span>
              {/* Nombre y orden en dos líneas: en el carrusel del celular el cuadro es angosto. */}
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium" title={category.name}>
                  {category.name}
                </span>
                <span className="text-muted-foreground text-sm tabular-nums">
                  Orden {category.position}
                </span>
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Editar ${category.name}`}
                onClick={() => onEdit(category)}
              >
                <Pencil aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CategoryForm({ editing, onDone }: { editing: Editing; onDone: () => void }) {
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const isNew = editing.kind === "new";
  const [formError, setFormError] = useState<string | null>(null);

  const form = useForm<CategoryValues>({
    resolver: zodResolver(
      isNew
        ? schema.extend({
            code: z.string().refine(isCategoryCode, "El código son 3 letras, por ejemplo GOL."),
          })
        : schema,
    ),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues:
      editing.kind === "edit"
        ? {
            code: editing.category.code,
            name: editing.category.name,
            position: String(editing.category.position),
          }
        : { code: "", name: "", position: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      if (editing.kind === "new") {
        const position = values.position === "" ? null : Number(values.position);
        const created = await create.mutateAsync({
          sport: editing.sport.code,
          category: { code: values.code, name: values.name, position },
        });
        toast.success(`Categoría ${created.code} creada`);
      } else {
        const changes: { name?: string; position?: number } = {};
        if (values.name !== editing.category.name) changes.name = values.name;
        // Vacío al editar = deja el orden como estaba.
        if (values.position !== "" && Number(values.position) !== editing.category.position) {
          changes.position = Number(values.position);
        }
        if (Object.keys(changes).length > 0) {
          await update.mutateAsync({ id: editing.category.id, changes });
        }
        toast.success("Categoría guardada");
      }
      onDone();
    } catch (error) {
      if (error instanceof AppError && error.code === "CATEGORY_EXISTS") {
        form.setError("code", { message: errorMessage(error) }, { shouldFocus: true });
        return;
      }
      setFormError(errorMessage(error));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>
          {isNew ? `Nueva categoría de ${editing.sport.name}` : `Editar ${editing.category.name}`}
        </DialogTitle>
        <DialogDescription>
          {isNew
            ? "El código no se puede cambiar después: entra en el ID de cada video."
            : `El código ${editing.category.code} no cambia: está en el ID de sus videos.`}
        </DialogDescription>
      </DialogHeader>

      {isNew ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor="categoria-codigo">Código</Label>
          <Input
            id="categoria-codigo"
            className="font-mono uppercase"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={3}
            placeholder="GOL"
            aria-invalid={errors.code ? true : undefined}
            aria-describedby={errors.code ? "categoria-codigo-error" : undefined}
            {...form.register("code")}
          />
          <FieldError id="categoria-codigo-error">{errors.code?.message}</FieldError>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <Label htmlFor="categoria-nombre">Nombre</Label>
        <Input
          id="categoria-nombre"
          autoComplete="off"
          maxLength={CATEGORY_NAME_MAX}
          placeholder="Golpes"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? "categoria-nombre-error" : undefined}
          {...form.register("name")}
        />
        <FieldError id="categoria-nombre-error">{errors.name?.message}</FieldError>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="categoria-orden">{isNew ? "Orden (opcional)" : "Orden"}</Label>
        <Input
          id="categoria-orden"
          inputMode="numeric"
          autoComplete="off"
          aria-invalid={errors.position ? true : undefined}
          aria-describedby={
            errors.position
              ? "categoria-orden-ayuda categoria-orden-error"
              : "categoria-orden-ayuda"
          }
          {...form.register("position")}
        />
        <p id="categoria-orden-ayuda" className="text-muted-foreground text-sm">
          {isNew ? "Sin orden, queda al final." : "Las de número menor van primero."}
        </p>
        <FieldError id="categoria-orden-error">{errors.position?.message}</FieldError>
      </div>

      <FieldError id="categoria-error">{formError}</FieldError>

      <DialogFooter>
        <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
          {isSubmitting ? (
            <>
              <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
              Guardando…
            </>
          ) : isNew ? (
            "Crear categoría"
          ) : (
            "Guardar"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}
