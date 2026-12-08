"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { errorMessage } from "@/shared/lib/error-messages";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Checkbox } from "@/shared/ui/checkbox";
import { FieldError } from "@/shared/ui/field-error";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { Textarea } from "@/shared/ui/textarea";

import {
  dayOptions,
  hasChanges,
  InvalidPlanFormError,
  MAX_LIST_ITEMS,
  publicChanges,
  toPublicDraft,
  publicIssues,
  dropMissing,
  type PlanPublicDraft,
  type PlanPublicField,
} from "../domain/plan-public";
import type { PlanTree, PlanVideoRef } from "../domain/plan-tree";
import { VIDEO_STATUS_LABEL } from "../domain/video-search";

import { useSavePlanPublic } from "./use-plans";
import { VideoPicker } from "./video-picker";

const NO_DAY = "sin-dia";

/** Ids de los campos, en el orden del formulario: el foco va al primero con problema. */
const FIELD_ID: Record<PlanPublicField, string> = {
  name: "plan-nombre",
  tagline: "plan-frase",
  description: "plan-descripcion",
  audience: "plan-para-quien",
  equipment: "plan-equipo",
  imageKey: "plan-imagen",
  sampleVideoId: "plan-muestra",
  sampleDayId: "plan-dia-ejemplo",
};
const FIELD_ORDER = Object.keys(FIELD_ID) as PlanPublicField[];

/**
 * Datos públicos del plan (spec `PlanPublicForm`, TF-39): lo que se ve en /planes/[deporte].
 * Una columna (UX.md); se guarda con un solo `PATCH` que lleva solo lo que cambió.
 */
export function PlanPublicForm({
  plan,
  onDirtyChange,
}: {
  plan: PlanTree;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [draft, setDraft] = useState<PlanPublicDraft>(() => toPublicDraft(plan));
  const draftRef = useRef(draft);
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);
  // Si el plan cambia por otro lado (borrar el día de ejemplo en «Rutinas», otra pestaña) y aquí
  // no había nada sin guardar, el formulario se pone al día. Si había cambios, se respetan, pero un
  // día de ejemplo que ya no existe se suelta (no se ve en el Select y la API lo rechazaría).
  const shownPlan = useRef(plan);
  useEffect(() => {
    if (shownPlan.current === plan) return;
    const clean = !hasChanges(publicChanges(draftRef.current, shownPlan.current));
    setDraft(clean ? toPublicDraft(plan) : dropMissing(draftRef.current, plan));
    shownPlan.current = plan;
  }, [plan]);
  const [submitted, setSubmitted] = useState(false);
  const [failedDraft, setFailedDraft] = useState<PlanPublicDraft | null>(null);
  const [picked, setPicked] = useState<PlanVideoRef | null>(null);
  const save = useSavePlanPublic(plan);

  const dirty = hasChanges(publicChanges(draft, plan));
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);
  const issues = submitted ? publicIssues(draft, plan) : {};
  const set = <K extends keyof PlanPublicDraft>(field: K, value: PlanPublicDraft[K]) =>
    setDraft((current) => ({ ...current, [field]: value }));

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const sent = draft;
    setSubmitted(true);
    setFailedDraft(null);
    // Se revisa antes de mandar (el caso de uso también lo hace): así no se toca la mutación.
    const found = publicIssues(sent, plan);
    const first = FIELD_ORDER.find((field) => found[field]);
    if (first) {
      focusField(FIELD_ID[first]);
      return;
    }
    save.mutate(sent, {
      onSuccess: (tree) => {
        // Lo que se siguió escribiendo mientras se guardaba se queda (y sigue sin guardar).
        if (draftRef.current === sent) {
          setDraft(toPublicDraft(tree));
          setSubmitted(false);
        }
        toast.success("Datos públicos guardados");
      },
      onError: () => setFailedDraft(sent),
    });
  }

  const saveError =
    save.isError && failedDraft === draft && !(save.error instanceof InvalidPlanFormError)
      ? errorMessage(save.error)
      : null;

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <TextField
        id={FIELD_ID.name}
        label="Nombre"
        value={draft.name}
        error={issues.name}
        onChange={(value) => set("name", value)}
      />
      <TextField
        id={FIELD_ID.tagline}
        label="Frase (opcional)"
        hint="Una línea bajo el nombre en la página del deporte."
        value={draft.tagline}
        error={issues.tagline}
        onChange={(value) => set("tagline", value)}
      />
      <TextField
        id={FIELD_ID.description}
        label="Descripción (opcional)"
        value={draft.description}
        error={issues.description}
        multiline
        rows={5}
        onChange={(value) => set("description", value)}
      />
      <TextField
        id={FIELD_ID.audience}
        label="Para quién es (opcional)"
        hint={`Una por línea, hasta ${MAX_LIST_ITEMS}.`}
        value={draft.audience}
        error={issues.audience}
        multiline
        rows={4}
        onChange={(value) => set("audience", value)}
      />
      <TextField
        id={FIELD_ID.equipment}
        label="Equipo (opcional)"
        hint={`Uno por línea, hasta ${MAX_LIST_ITEMS}.`}
        value={draft.equipment}
        error={issues.equipment}
        multiline
        rows={4}
        onChange={(value) => set("equipment", value)}
      />
      <TextField
        id={FIELD_ID.imageKey}
        label="Foto (opcional)"
        hint="Ruta en el bucket público, como plans/boxeo.jpg."
        value={draft.imageKey}
        error={issues.imageKey}
        mono
        onChange={(value) => set("imageKey", value)}
      />

      <SampleVideoField
        plan={plan}
        value={draft.sampleVideoId}
        picked={picked}
        onChange={(video) => {
          setPicked(video);
          set("sampleVideoId", video?.id ?? null);
        }}
      />
      <SampleDayField
        plan={plan}
        value={draft.sampleDayId}
        onChange={(dayId) => set("sampleDayId", dayId)}
      />

      <div className="flex min-h-11 items-start gap-3 py-1">
        <Checkbox
          id="plan-publicado"
          checked={draft.published}
          onCheckedChange={(checked) => set("published", checked === true)}
          className="mt-0.5"
        />
        <label htmlFor="plan-publicado" className="flex flex-col gap-0.5 text-sm leading-6">
          <span className="font-medium">Publicado</span>
          <span className="text-muted-foreground">
            Sin publicar, el plan no sale en la página del deporte.
          </span>
        </label>
      </div>

      <div className="flex flex-col items-start gap-2">
        <Button type="submit" disabled={save.isPending || !dirty}>
          {save.isPending ? (
            <>
              <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
              Guardando…
            </>
          ) : (
            "Guardar datos públicos"
          )}
        </Button>
        {dirty ? <p className="text-muted-foreground text-sm">Cambios sin guardar.</p> : null}
        <FieldError id="plan-publico-error">{saveError}</FieldError>
      </div>
    </form>
  );
}

function focusField(id: string) {
  const element = document.getElementById(id);
  element?.scrollIntoView({ block: "center" });
  element?.focus({ preventScroll: true });
}

function TextField({
  id,
  label,
  hint,
  value,
  error,
  multiline,
  rows,
  mono,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  error: string | undefined;
  multiline?: boolean;
  rows?: number;
  mono?: boolean;
  onChange: (value: string) => void;
}) {
  const describedBy = [hint ? `${id}-ayuda` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(" ");
  const props = {
    id,
    value,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy || undefined,
  };
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {multiline ? (
        <Textarea {...props} rows={rows} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <Input
          {...props}
          className={mono ? "font-mono" : undefined}
          spellCheck={mono ? false : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {hint ? (
        <p id={`${id}-ayuda`} className="text-muted-foreground text-sm">
          {hint}
        </p>
      ) : null}
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

function FieldGroup({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <div role="group" aria-labelledby={`${id}-titulo`} className="flex flex-col gap-1.5">
      <p id={`${id}-titulo`} className="text-sm font-medium">
        {label}
      </p>
      {children}
    </div>
  );
}

/** Muestra gratis: un video listo de la biblioteca (la API rechaza los demás con INVALID_PLAN). */
function SampleVideoField({
  plan,
  value,
  picked,
  onChange,
}: {
  plan: PlanTree;
  value: string | null;
  picked: PlanVideoRef | null;
  onChange: (video: PlanVideoRef | null) => void;
}) {
  const [picking, setPicking] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const video = useMemo(
    () =>
      value ? (picked?.id === value ? picked : plan.videos.find(({ id }) => id === value)) : null,
    [value, picked, plan.videos],
  );

  return (
    <FieldGroup label="Muestra gratis (opcional)" id={FIELD_ID.sampleVideoId}>
      <p className="text-muted-foreground text-sm">
        Un video que cualquiera puede ver en la página del deporte. Tiene que estar listo.
      </p>
      {value ? (
        <div className="border-border bg-muted/40 flex min-h-11 max-w-full items-center gap-3 self-start rounded-lg border px-3 py-1">
          <span className="flex min-w-0 flex-col text-sm">
            <span className="font-mono">{value}</span>
            {video ? (
              <span className="text-muted-foreground truncate text-xs">{video.title}</span>
            ) : null}
          </span>
          {video && video.status !== "ready" ? (
            <Badge variant="warning">{VIDEO_STATUS_LABEL[video.status]}</Badge>
          ) : null}
        </div>
      ) : (
        <p className="text-sm">Sin muestra gratis.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          ref={button}
          id={FIELD_ID.sampleVideoId}
          type="button"
          variant="outline"
          onClick={() => setPicking(true)}
        >
          {value ? "Cambiar muestra" : "Elegir muestra"}
        </Button>
        {value ? (
          <Button type="button" variant="ghost" onClick={() => onChange(null)}>
            Quitar muestra
          </Button>
        ) : null}
      </div>
      <VideoPicker
        open={picking}
        onOpenChange={setPicking}
        title="Elegir muestra gratis"
        description="Solo videos listos. Busca por ID o título."
        onlyReady
        selectedLabel="Es la muestra"
        sport={plan.sport}
        selectedIds={value ? [value] : []}
        onPick={onChange}
        returnFocus={() => button.current}
      />
    </FieldGroup>
  );
}

/** Día de ejemplo: cualquier día del plan, para la vista previa de la página del deporte. */
function SampleDayField({
  plan,
  value,
  onChange,
}: {
  plan: PlanTree;
  value: string | null;
  onChange: (dayId: string | null) => void;
}) {
  const options = useMemo(() => dayOptions(plan), [plan]);
  const current = value && options.some(({ id }) => id === value) ? value : NO_DAY;

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={FIELD_ID.sampleDayId}>Día de ejemplo (opcional)</Label>
      <Select value={current} onValueChange={(next) => onChange(next === NO_DAY ? null : next)}>
        <SelectTrigger id={FIELD_ID.sampleDayId} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NO_DAY}>Sin día de ejemplo</SelectItem>
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-muted-foreground text-sm">
        {options.length === 0
          ? "El plan todavía no tiene días: agrégalos en «Rutinas»."
          : "La página del deporte muestra su rutina como ejemplo."}
      </p>
    </div>
  );
}
