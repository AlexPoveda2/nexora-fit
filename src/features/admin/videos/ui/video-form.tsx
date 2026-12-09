"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "@/shared/lib/zod";

import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { Textarea } from "@/shared/ui/textarea";

import {
  VIDEO_DESCRIPTION_MAX,
  VIDEO_LEVEL_LABEL,
  VIDEO_TITLE_MAX,
  type Sport,
  type VideoChanges,
  type VideoDetail,
  type VideoDraft,
  type VideoLevel,
} from "../domain/video";
import { normalizeVideoId, videoIdProblem } from "../domain/video-id";

import { CATEGORIES_PATH } from "./paths";
import { useNextVideoId } from "./use-video-mutations";

const NO_LEVEL = "none";

const ID_FORMAT = "El ID tiene la forma BOX-GOL-001.";
const ID_TAKEN_REPLACED =
  "Ese ID ya lo tomó otro video. Te pusimos el siguiente libre: revísalo y registra de nuevo.";

const fields = z.object({
  sport: z.string().min(1, "Elige el deporte."),
  category: z.string().min(1, "Elige la categoría."),
  id: z.string().trim().min(1, "Escribe el ID del video."),
  title: z
    .string()
    .trim()
    .min(1, "Escribe el título.")
    .max(VIDEO_TITLE_MAX, `El título admite hasta ${VIDEO_TITLE_MAX} caracteres.`),
  description: z
    .string()
    .trim()
    .max(VIDEO_DESCRIPTION_MAX, `La descripción admite hasta ${VIDEO_DESCRIPTION_MAX} caracteres.`),
  level: z.enum([NO_LEVEL, "basic", "intermediate"]),
});

// Al editar, el ID ya está registrado y no cambia, aunque la categoría sí: no se revisa su prefijo.
const editSchema = fields;
const registerSchema = fields.superRefine((values, ctx) => {
  if (!values.sport || !values.category || !values.id) return;
  const problem = videoIdProblem(values.id, values.sport, values.category);
  if (problem === "format") ctx.addIssue({ code: "custom", path: ["id"], message: ID_FORMAT });
  if (problem === "prefix") {
    ctx.addIssue({
      code: "custom",
      path: ["id"],
      message: `El ID empieza por ${values.sport}-${values.category}- en esta categoría.`,
    });
  }
});

type VideoFormValues = z.infer<typeof fields>;

type VideoFormProps = {
  sports: readonly Sport[];
  submitLabel: string;
  busyLabel: string;
} & (
  | { mode: "register"; onSubmit: (draft: VideoDraft) => Promise<unknown> }
  | { mode: "edit"; video: VideoDetail; onSubmit: (changes: VideoChanges) => Promise<unknown> }
);

function toLevel(value: VideoFormValues["level"]): VideoLevel | null {
  return value === NO_LEVEL ? null : value;
}

/**
 * Registrar o editar un video (spec VideoForm). Al registrar: deporte, categoría y el ID sugerido
 * por la API (`next-id`) en `font-mono`, validado con el formato `BOX-GOL-001` y el prefijo de la
 * categoría. Al editar, el ID y el deporte no cambian (los planes referencian el ID); la categoría
 * sí, dentro del mismo deporte. Una columna; el error de la API, junto al campo o al pie.
 */
export function VideoForm(props: VideoFormProps) {
  const { sports, mode } = props;
  const [formError, setFormError] = useState<string | null>(null);
  const video = props.mode === "edit" ? props.video : null;

  const form = useForm<VideoFormValues>({
    resolver: zodResolver(mode === "register" ? registerSchema : editSchema),
    mode: "onSubmit",
    // Al escribir y no al salir del campo, como en los demás formularios (issue #127).
    reValidateMode: "onChange",
    defaultValues: {
      sport: video?.sport ?? "",
      category: video?.category ?? "",
      id: video?.id ?? "",
      title: video?.title ?? "",
      description: video?.description ?? "",
      level: video?.suggestedLevel ?? NO_LEVEL,
    },
  });
  const { errors } = form.formState;
  const [sport, category] = useWatch({ control: form.control, name: ["sport", "category"] });
  const categories = sports.find((s) => s.code === sport)?.categories ?? [];

  // Tras registrar, el formulario queda quieto mientras se navega al detalle (sin segundo envío).
  const [registered, setRegistered] = useState(false);

  // El ID sugerido reemplaza al anterior mientras la persona no lo haya cambiado a mano.
  const nextId = useNextVideoId(mode === "register" ? sport || null : null, category || null);
  const lastSuggested = useRef("");
  useEffect(() => {
    if (mode !== "register" || registered || !nextId.data) return;
    const current = form.getValues("id");
    if (current === "" || current === lastSuggested.current) {
      // Un ID rechazado por la API conserva su aviso: el valor nuevo se explica ahí.
      const serverError = form.getFieldState("id").error?.type === "server";
      form.setValue("id", nextId.data, {
        shouldValidate: form.formState.isSubmitted && !serverError,
      });
    }
    lastSuggested.current = nextId.data;
  }, [mode, registered, nextId.data, form]);

  /** Un error de la API que es de un campo va ahí; el resto, al pie. */
  function showError(error: unknown) {
    const code = error instanceof AppError ? error.code : null;
    if (code === "VIDEO_ID_TAKEN" && form.getValues("id") === lastSuggested.current) {
      // Otro admin registró el sugerido: se pone el siguiente libre y se dice.
      form.setError("id", { type: "server", message: ID_TAKEN_REPLACED }, { shouldFocus: true });
      void nextId.refetch();
      return;
    }
    if (code === "VIDEO_ID_TAKEN" || code === "INVALID_VIDEO_ID") {
      form.setError("id", { type: "server", message: errorMessage(error) }, { shouldFocus: true });
      return;
    }
    setFormError(errorMessage(error));
  }

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    const level = toLevel(values.level);
    try {
      if (props.mode === "register") {
        await props.onSubmit({
          id: normalizeVideoId(values.id),
          title: values.title,
          description: values.description,
          sport: values.sport,
          category: values.category,
          suggestedLevel: level,
        });
        setRegistered(true);
        return;
      }
      const current = props.video;
      const changes: VideoChanges = {};
      // Contra lo guardado sin espacios de más (como lo deja el formulario): un espacio viejo al
      // final no cuenta como cambio.
      if (values.title !== current.title.trim()) changes.title = values.title;
      if (values.description !== current.description.trim()) {
        changes.description = values.description;
      }
      if (values.category !== current.category) changes.category = values.category;
      if (level !== current.suggestedLevel) changes.suggestedLevel = level;
      await props.onSubmit(changes);
    } catch (error) {
      showError(error);
    }
  });
  // RHF no admite un segundo envío mientras el primero sigue en curso.
  const busy = form.formState.isSubmitting || registered;

  const describedBy = (id: string, help?: string) =>
    [help, errors[id as keyof VideoFormValues] && `video-${id}-error`].filter(Boolean).join(" ") ||
    undefined;

  return (
    <form onSubmit={onSubmit} noValidate className="flex w-full max-w-xl flex-col gap-5">
      {mode === "register" ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor="video-sport">Deporte</Label>
          <Controller
            control={form.control}
            name="sport"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value);
                  form.setValue("category", "");
                }}
              >
                <SelectTrigger
                  id="video-sport"
                  ref={field.ref}
                  className="w-full"
                  aria-invalid={errors.sport ? true : undefined}
                  aria-describedby={describedBy("sport")}
                >
                  <SelectValue placeholder="Elige el deporte" />
                </SelectTrigger>
                <SelectContent>
                  {sports.map((s) => (
                    <SelectItem key={s.code} value={s.code}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          <FieldError id="video-sport-error">{errors.sport?.message}</FieldError>
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium">Deporte</p>
          <p className="text-muted-foreground">
            {sports.find((s) => s.code === video?.sport)?.name ?? video?.sport}
          </p>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="video-category">Categoría</Label>
        <Controller
          control={form.control}
          name="category"
          render={({ field }) => (
            <Select
              value={field.value}
              onValueChange={field.onChange}
              disabled={!sport || categories.length === 0}
            >
              <SelectTrigger
                id="video-category"
                ref={field.ref}
                className="w-full"
                aria-invalid={errors.category ? true : undefined}
                aria-describedby={describedBy(
                  "category",
                  mode === "edit" ? "video-category-help" : undefined,
                )}
              >
                <SelectValue placeholder="Elige la categoría" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.code}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        {mode === "edit" ? (
          <p id="video-category-help" className="text-muted-foreground text-sm">
            El ID no cambia aunque cambies la categoría: los planes lo usan.
          </p>
        ) : null}
        {sport && categories.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Este deporte aún no tiene categorías.{" "}
            <Link href={CATEGORIES_PATH} className="text-foreground underline underline-offset-4">
              Crear una
            </Link>
          </p>
        ) : null}
        <FieldError id="video-category-error">{errors.category?.message}</FieldError>
      </div>

      {mode === "register" ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor="video-id">ID</Label>
          <Input
            id="video-id"
            className="font-mono uppercase"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="BOX-GOL-001"
            aria-invalid={errors.id ? true : undefined}
            aria-describedby={describedBy("id", "video-id-help")}
            {...form.register("id")}
          />
          <p id="video-id-help" className="text-muted-foreground text-sm" aria-live="polite">
            {nextId.isFetching
              ? "Buscando el siguiente ID libre…"
              : nextId.isError
                ? "No pudimos sugerir el ID. Escríbelo con la forma BOX-GOL-001."
                : "Te sugerimos el siguiente libre de la categoría. No cambia después."}
          </p>
          <FieldError id="video-id-error">{errors.id?.message}</FieldError>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <Label htmlFor="video-title">Título</Label>
        <Input
          id="video-title"
          autoComplete="off"
          maxLength={VIDEO_TITLE_MAX}
          placeholder="Golpe recto"
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={describedBy("title")}
          {...form.register("title")}
        />
        <FieldError id="video-title-error">{errors.title?.message}</FieldError>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="video-description">Descripción (opcional)</Label>
        <Textarea
          id="video-description"
          rows={4}
          maxLength={VIDEO_DESCRIPTION_MAX}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={describedBy("description")}
          {...form.register("description")}
        />
        <FieldError id="video-description-error">{errors.description?.message}</FieldError>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="video-level">Nivel sugerido (opcional)</Label>
        <Controller
          control={form.control}
          name="level"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id="video-level" ref={field.ref} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_LEVEL}>Sin nivel</SelectItem>
                {(Object.keys(VIDEO_LEVEL_LABEL) as VideoLevel[]).map((level) => (
                  <SelectItem key={level} value={level}>
                    {VIDEO_LEVEL_LABEL[level]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </div>

      <FieldError id="video-form-error">{formError}</FieldError>

      <Button
        type="submit"
        size="lg"
        className="w-full md:w-fit"
        disabled={busy}
        aria-describedby={formError ? "video-form-error" : undefined}
      >
        {busy ? (
          <>
            <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
            {props.busyLabel}
          </>
        ) : (
          props.submitLabel
        )}
      </Button>
    </form>
  );
}
