"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, Pencil, Plus } from "lucide-react";
import { useState } from "react";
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
 */
export function CategoryManager() {
  const sports = useSports();
  const [editing, setEditing] = useState<Editing | null>(null);

  return (
    <div className="flex flex-col gap-4 px-4 py-6 lg:px-8 lg:py-10">
      <BackLink href={VIDEOS_PATH}>Videos</BackLink>
      <h1 className="font-display text-display-2 tracking-[0.01em]">Categorías</h1>
      <p className="text-muted-foreground max-w-xl text-sm">
        Agrupan los videos de cada deporte y dan la parte del medio del ID (GOL en BOX-GOL-001).
      </p>

      {sports.isPending ? (
        <div className="flex max-w-3xl flex-col gap-3" aria-busy aria-label="Cargando categorías">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-32 w-full" />
          ))}
        </div>
      ) : sports.isError ? (
        <ErrorState message={errorMessage(sports.error)} onRetry={() => void sports.refetch()} />
      ) : (
        <div className="flex max-w-3xl flex-col gap-8">
          {sports.data.map((sport) => (
            <section
              key={sport.code}
              aria-labelledby={`deporte-${sport.code}`}
              className="flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 id={`deporte-${sport.code}`} className="text-xl font-medium">
                  {sport.name}{" "}
                  <span className="text-muted-foreground font-mono text-sm">{sport.code}</span>
                </h2>
                <Button
                  variant="outline"
                  onClick={() => setEditing({ kind: "new", sport })}
                  aria-label={`Nueva categoría de ${sport.name}`}
                >
                  <Plus aria-hidden />
                  Nueva
                </Button>
              </div>
              {sport.categories.length === 0 ? (
                <p className="text-muted-foreground text-sm">Todavía no tiene categorías.</p>
              ) : (
                <ul className="divide-border border-border divide-y rounded-lg border">
                  {sport.categories.map((category) => (
                    <li key={category.id} className="flex items-center gap-3 py-1 pr-1 pl-4">
                      <span className="font-mono text-sm">{category.code}</span>
                      <span className="min-w-0 flex-1 truncate font-medium">{category.name}</span>
                      <span className="text-muted-foreground text-sm tabular-nums">
                        Orden {category.position}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Editar ${category.name}`}
                        onClick={() => setEditing({ kind: "edit", sport, category })}
                      >
                        <Pencil aria-hidden />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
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
