"use client";

import { useMutation } from "@tanstack/react-query";
import { CircleAlert, FileText, LoaderCircle, TriangleAlert } from "lucide-react";
import { useId, useState } from "react";

import { useContainer } from "@/core/use-container";
import { errorMessage } from "@/shared/lib/error-messages";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog";
import { FieldError } from "@/shared/ui/field-error";
import { Label } from "@/shared/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { Textarea } from "@/shared/ui/textarea";

import { previewRoutine } from "../application/use-cases/preview-routine";
import { blockLabel } from "../domain/day-draft";
import { LEVEL_LABEL } from "../domain/plan-tree";
import {
  exerciseCount,
  exerciseDetails,
  InvalidRoutineTextError,
  parsedDayLabel,
  suggestedDayIndex,
  type ParsedDay,
  type RoutinePreview,
} from "../domain/routine-import";

type ImportRoutineDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Semana y número del día que se edita: se propone cargar el mismo día del texto. */
  at: { week: number; number: number };
  onLoad: (day: ParsedDay) => void;
};

/**
 * Importar una rutina pegada de Google Docs (spec `ImportRoutineDialog`, TF-50): texto a la
 * izquierda y vista previa a la derecha (abajo en el celular, donde ocupa la pantalla completa).
 * La API la lee sin guardar nada; «Cargar en el editor» llena el borrador del día.
 */
export function ImportRoutineDialog({ open, onOpenChange, at, onLoad }: ImportRoutineDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "flex flex-col gap-4 sm:max-h-[calc(100dvh-4rem)] sm:max-w-[min(64rem,calc(100%-2rem))]",
          // Celular: pantalla completa, con el área segura.
          "max-sm:inset-0 max-sm:h-dvh max-sm:max-w-none max-sm:translate-0 max-sm:rounded-none max-sm:pt-[calc(1rem+env(safe-area-inset-top))] max-sm:pr-[calc(1rem+env(safe-area-inset-right))] max-sm:pb-[calc(1rem+env(safe-area-inset-bottom))] max-sm:pl-[calc(1rem+env(safe-area-inset-left))] max-sm:ring-0",
        )}
      >
        <DialogHeader className="pr-10">
          <DialogTitle className="text-lg">Importar desde texto</DialogTitle>
          <DialogDescription>
            Pega la rutina con la plantilla de Docs y revisa la vista previa. Al cargarla se
            reemplazan el título, la duración y los bloques de este día; no se guarda hasta que
            toques «Guardar día».
          </DialogDescription>
        </DialogHeader>
        {/* Solo se monta abierto: cada vez arranca de cero. */}
        {open ? (
          <ImportBody
            at={at}
            onLoad={(day) => {
              onLoad(day);
              onOpenChange(false);
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ImportBody({ at, onLoad }: Pick<ImportRoutineDialogProps, "at" | "onLoad">) {
  const { plansEditor } = useContainer();
  const textId = useId();
  const [text, setText] = useState("");
  const [chosen, setChosen] = useState(0);
  const preview = useMutation({
    mutationFn: (value: string) => previewRoutine(plansEditor, value),
  });

  const textError = preview.error instanceof InvalidRoutineTextError ? preview.error.issue : null;
  const day = preview.data?.days[chosen];

  return (
    <>
      <div className="-mx-4 grid min-h-0 flex-1 gap-6 overflow-y-auto px-4 lg:grid-cols-2">
        <form
          className="flex min-w-0 flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            // Por llamada: solo la última respuesta elige el día (una vieja, descartada, no).
            preview.mutate(text, {
              onSuccess: (result) => setChosen(suggestedDayIndex(result.days, at)),
            });
          }}
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={textId}>Texto de la rutina</Label>
            <Textarea
              id={textId}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                // La vista previa es la de otro texto: hay que volver a pedirla.
                if (!preview.isIdle) preview.reset();
              }}
              placeholder={
                "SEMANA 1 · DÍA 1 (Lunes) · 50 min\nCALENTAMIENTO\n- Saltar lazo — 3 rondas de 1 min [[GEN-MOV-002]]"
              }
              spellCheck={false}
              className="field-sizing-fixed h-56 resize-y font-mono lg:h-80"
              aria-invalid={textError ? true : undefined}
              aria-describedby={textError ? `${textId}-error` : undefined}
            />
            <FieldError id={`${textId}-error`}>{textError}</FieldError>
          </div>
          <Button
            type="submit"
            variant="outline"
            className="max-sm:w-full sm:self-start"
            disabled={preview.isPending}
          >
            {preview.isPending ? (
              <>
                <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
                Leyendo…
              </>
            ) : (
              <>
                <FileText aria-hidden />
                Ver vista previa
              </>
            )}
          </Button>
        </form>

        <section aria-labelledby={`${textId}-preview`} className="flex min-w-0 flex-col gap-3">
          <h3 id={`${textId}-preview`} className="text-base font-medium">
            Vista previa
          </h3>
          <div aria-live="polite" className="flex flex-col gap-4">
            {preview.data ? (
              <Preview
                preview={preview.data}
                chosen={chosen}
                onChoose={setChosen}
                selectId={`${textId}-day`}
              />
            ) : preview.isError && !textError ? (
              <p role="alert" className="text-danger flex items-start gap-1.5 text-sm">
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                {errorMessage(preview.error)}
              </p>
            ) : (
              <p className="text-muted-foreground text-sm">
                {preview.isPending
                  ? "Leyendo la rutina…"
                  : "Pega el texto y toca «Ver vista previa»."}
              </p>
            )}
          </div>
        </section>
      </div>

      <DialogFooter>
        <Button type="button" disabled={!day} onClick={() => day && onLoad(day)}>
          Cargar en el editor
        </Button>
      </DialogFooter>
    </>
  );
}

function Preview({
  preview,
  chosen,
  onChoose,
  selectId,
}: {
  preview: RoutinePreview;
  chosen: number;
  onChoose: (index: number) => void;
  selectId: string;
}) {
  const unknown = new Set(preview.unknownVideoIds);
  const day = preview.days[chosen];
  const source = [preview.planName, preview.level ? LEVEL_LABEL[preview.level] : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <p className="text-muted-foreground text-sm">
        {source ? `${source} · ` : ""}
        {preview.days.length === 1 ? "1 día" : `${preview.days.length} días`}
      </p>

      {preview.unknownVideoIds.length > 0 ? (
        <Notice tone="danger" title="Videos que no existen en la biblioteca">
          <p className="font-mono break-words">{preview.unknownVideoIds.join(", ")}</p>
          <p>Corrígelos en el texto o quítalos en el editor: con ellos el día no se guarda.</p>
        </Notice>
      ) : null}

      {preview.unrecognized.length > 0 ? (
        <Notice
          tone="warning"
          title={
            preview.unrecognized.length === 1
              ? "1 línea no encajó en la plantilla"
              : `${preview.unrecognized.length} líneas no encajaron en la plantilla`
          }
        >
          <ul className="flex max-h-40 flex-col gap-1 overflow-y-auto">
            {preview.unrecognized.map((line) => (
              <li key={line.line} className="break-words">
                <span className="font-medium">Línea {line.line}:</span>{" "}
                <span className="font-mono">{line.text}</span>
              </li>
            ))}
          </ul>
        </Notice>
      ) : null}

      {preview.days.length === 0 ? (
        <p className="text-sm">
          No encontramos ningún día. Cada día empieza con una línea como «SEMANA 1 · DÍA 1 (Lunes) ·
          50 min».
        </p>
      ) : (
        <>
          {preview.days.length > 1 ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={selectId}>Día que se carga</Label>
              <Select value={String(chosen)} onValueChange={(value) => onChoose(Number(value))}>
                <SelectTrigger id={selectId} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {preview.days.map((option, index) => (
                    <SelectItem key={index} value={String(index)}>
                      {parsedDayLabel(option)} · {option.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          {day ? <DayPreview day={day} unknown={unknown} /> : null}
        </>
      )}
    </>
  );
}

function DayPreview({ day, unknown }: { day: ParsedDay; unknown: ReadonlySet<string> }) {
  const count = exerciseCount(day);
  return (
    <article className="border-border flex flex-col gap-3 rounded-lg border p-3">
      <header className="flex flex-col gap-0.5">
        <p className="text-muted-foreground text-sm">{parsedDayLabel(day)}</p>
        <p className="font-medium break-words">{day.title}</p>
        <p className="text-muted-foreground text-sm">
          {day.durationMin === null
            ? "Sin minutos en el texto: se queda la duración actual del día."
            : `${day.durationMin} min`}{" "}
          · {count === 1 ? "1 ejercicio" : `${count} ejercicios`}
        </p>
      </header>
      {day.blocks.length === 0 ? (
        <p className="text-muted-foreground text-sm">Sin bloques: día de descanso.</p>
      ) : (
        day.blocks.map((block, b) => (
          <div key={b} className="flex flex-col gap-1.5">
            <p className="text-sm font-medium break-words">
              {blockLabel({ type: block.type, title: block.title ?? "" })}
            </p>
            <ul className="flex flex-col gap-2">
              {block.exercises.map((exercise, e) => {
                const details = exerciseDetails(exercise);
                return (
                  <li key={e} className="flex flex-col gap-1 text-sm">
                    <span className="break-words">{exercise.name}</span>
                    {details ? (
                      <span className="text-muted-foreground break-words">{details}</span>
                    ) : null}
                    {exercise.videoIds.length > 0 ? (
                      <span className="flex flex-wrap gap-1">
                        {exercise.videoIds.map((id, v) =>
                          unknown.has(id) ? (
                            <Badge
                              key={`${id}-${v}`}
                              variant="danger"
                              className="font-mono normal-case"
                            >
                              <CircleAlert aria-hidden />
                              {id}
                              <span className="sr-only">(no existe)</span>
                            </Badge>
                          ) : (
                            <Badge
                              key={`${id}-${v}`}
                              variant="neutral"
                              className="font-mono normal-case"
                            >
                              {id}
                            </Badge>
                          ),
                        )}
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        ))
      )}
    </article>
  );
}

function Notice({
  tone,
  title,
  children,
}: {
  tone: "danger" | "warning";
  title: string;
  children: React.ReactNode;
}) {
  const Icon = tone === "danger" ? CircleAlert : TriangleAlert;
  return (
    <div
      className={cn(
        "flex flex-col gap-1.5 rounded-lg border p-3 text-sm",
        tone === "danger" ? "border-danger/40 bg-danger/5" : "border-warning/40 bg-warning/5",
      )}
    >
      <p className={cn("flex items-start gap-1.5 font-medium", tone === "danger" && "text-danger")}>
        <Icon
          className={cn("mt-0.5 size-4 shrink-0", tone === "warning" && "text-warning")}
          aria-hidden
        />
        {title}
      </p>
      {children}
    </div>
  );
}
