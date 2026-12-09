"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Controller, useForm, type FieldErrors } from "react-hook-form";
import { toast } from "sonner";
import { z } from "@/shared/lib/zod";

import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { STUDENT_HOME_PATH } from "@/shared/lib/student-session";
import { Button } from "@/shared/ui/button";
import { Checkbox } from "@/shared/ui/checkbox";
import { FieldError } from "@/shared/ui/field-error";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { Textarea } from "@/shared/ui/textarea";

import {
  AGE_MAX,
  AGE_MIN,
  combineEquipment,
  DAYS_MAX,
  DAYS_MIN,
  EQUIPMENT_ITEM_MAX,
  EQUIPMENT_MAX_ITEMS,
  EQUIPMENT_OPTIONS,
  FITNESS_LEVEL_LABEL,
  FITNESS_LEVELS,
  GOAL_MAX,
  INJURIES_MAX,
  parseOtherEquipment,
  QUESTIONNAIRE_SPORTS,
  rejectedField,
  SPORT_LABEL,
  splitEquipment,
  type FitnessLevel,
  type Questionnaire,
  type QuestionnaireField,
  type QuestionnaireSport,
} from "../domain/questionnaire";

import { useSubmitQuestionnaire } from "./use-questionnaire";

// Largo como lo cuenta la API (un emoji es un carácter).
const length = (text: string) => [...text.trim()].length;
const DAY_OPTIONS = Array.from({ length: DAYS_MAX - DAYS_MIN + 1 }, (_, i) => String(DAYS_MIN + i));

const schema = z
  .object({
    goal: z
      .string()
      .refine((goal) => length(goal) > 0, "Cuéntale a Sam qué quieres lograr.")
      .refine((goal) => length(goal) <= GOAL_MAX, `Máximo ${GOAL_MAX} caracteres.`),
    sports: z.array(z.enum(QUESTIONNAIRE_SPORTS)).min(1, "Elige al menos un deporte."),
    level: z.union([z.enum(FITNESS_LEVELS), z.literal("")]).refine(Boolean, "Elige tu nivel."),
    daysAvailable: z.string().refine((days) => DAY_OPTIONS.includes(days), "Elige cuántos días."),
    injuries: z
      .string()
      .refine((injuries) => length(injuries) <= INJURIES_MAX, `Máximo ${INJURIES_MAX} caracteres.`),
    equipment: z.array(z.string()),
    otherEquipment: z
      .string()
      .refine(
        (other) => parseOtherEquipment(other).every((item) => length(item) <= EQUIPMENT_ITEM_MAX),
        `Cada equipo puede tener hasta ${EQUIPMENT_ITEM_MAX} caracteres. Sepáralos con comas.`,
      ),
    age: z.string().refine((raw) => {
      const age = Number(raw.trim());
      return /^\d+$/.test(raw.trim()) && age >= AGE_MIN && age <= AGE_MAX;
    }, `Escribe tu edad en números, de ${AGE_MIN} a ${AGE_MAX} años.`),
  })
  .refine(
    ({ equipment, otherEquipment }) =>
      combineEquipment(equipment, otherEquipment).length <= EQUIPMENT_MAX_ITEMS,
    {
      path: ["otherEquipment"],
      message: `Puedes anotar hasta ${EQUIPMENT_MAX_ITEMS} equipos en total.`,
    },
  );

type FormValues = z.infer<typeof schema>;

/** El campo del formulario donde se marca lo que rechazó la API. */
const FORM_FIELD: Record<QuestionnaireField, keyof FormValues> = {
  goal: "goal",
  sports: "sports",
  level: "level",
  daysAvailable: "daysAvailable",
  injuries: "injuries",
  equipment: "otherEquipment",
  age: "age",
};

// Orden de los campos en pantalla: al enviar con errores, el foco va al primero (UX.md).
const FIELD_ORDER: (keyof FormValues)[] = [
  "goal",
  "sports",
  "level",
  "daysAvailable",
  "injuries",
  "otherEquipment",
  "age",
];

const ID = {
  goal: "cuestionario-objetivo",
  sports: "cuestionario-deportes",
  level: "cuestionario-nivel",
  daysAvailable: "cuestionario-dias",
  injuries: "cuestionario-lesiones",
  equipment: "cuestionario-equipo",
  otherEquipment: "cuestionario-otro-equipo",
  age: "cuestionario-edad",
} satisfies Record<keyof FormValues, string>;

function toValues(saved: Questionnaire | null): FormValues {
  if (!saved) {
    return {
      goal: "",
      sports: [],
      level: "",
      daysAvailable: "",
      injuries: "",
      equipment: [],
      otherEquipment: "",
      age: "",
    };
  }
  const { checked, other } = splitEquipment(saved.equipment);
  return {
    goal: saved.goal,
    sports: saved.sports,
    level: saved.level,
    daysAvailable: String(saved.daysAvailable),
    injuries: saved.injuries ?? "",
    equipment: checked,
    otherEquipment: other,
    age: String(saved.age),
  };
}

const describedBy = (id: string, error: unknown, help?: string) =>
  [help, error ? `${id}-error` : undefined].filter(Boolean).join(" ") || undefined;

/** Mensaje del envío fallido. Sin acceso vigente, «No tienes acceso a este plan» confundiría. */
function submitErrorMessage(error: unknown): string {
  if (error instanceof AppError && error.code === "NO_ACCESS") {
    return "Tu acceso directo no está vigente: ya no puedes enviar el cuestionario.";
  }
  if (rejectedField(error)) return "Revisa la respuesta marcada.";
  return errorMessage(error);
}

/**
 * Cuestionario del acceso directo (spec `QuestionnaireForm`, TF-51), con RHF + Zod: una columna,
 * deportes y equipo con casillas, nivel con radios, días con `Select` y lesiones con la nota
 * «Solo Sam ve esta información». Con respuestas guardadas, llega precargado para editarlas.
 * Las respuestas son datos de salud: no se registran en consola, analítica ni logs.
 */
export function QuestionnaireForm({
  saved,
  readOnly = false,
}: {
  saved: Questionnaire | null;
  /** Sin acceso directo vigente: se ven las respuestas, pero la API ya no deja cambiarlas. */
  readOnly?: boolean;
}) {
  const router = useRouter();
  const submit = useSubmitQuestionnaire();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    // Como el checkout (#127): tras el primer intento se revalida al escribir.
    reValidateMode: "onChange",
    defaultValues: toValues(saved),
  });
  const { errors } = form.formState;

  // La API rechazó un campo (422 `INVALID_QUESTIONNAIRE`): se marca y recibe el foco.
  useEffect(() => {
    const field = rejectedField(submit.error);
    if (!field) return;
    const name = FORM_FIELD[field];
    form.setError(name, { message: "Revisa esta respuesta." }, { shouldFocus: true });
  }, [submit.error, form]);

  const onSubmit = form.handleSubmit(
    (values) =>
      submit.mutate(
        {
          goal: values.goal,
          sports: values.sports,
          level: values.level as FitnessLevel,
          daysAvailable: Number(values.daysAvailable),
          injuries: values.injuries,
          equipment: combineEquipment(values.equipment, values.otherEquipment),
          age: Number(values.age.trim()),
        },
        {
          onSuccess: () => {
            toast.success(saved ? "Cuestionario actualizado" : "Cuestionario enviado");
            router.push(STUDENT_HOME_PATH);
          },
        },
      ),
    (invalid) => focusFirst(invalid),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="flex w-full max-w-xl flex-col gap-6">
      {/* `disabled` en un fieldset apaga todos sus controles, también los botones de Radix. */}
      <fieldset disabled={readOnly} className="contents">
        <div className="flex flex-col gap-2">
          <Label htmlFor={ID.goal}>¿Qué quieres lograr?</Label>
          <Textarea
            id={ID.goal}
            rows={3}
            placeholder="Por ejemplo: bajar de peso y aprender a boxear"
            aria-invalid={errors.goal ? true : undefined}
            aria-describedby={describedBy(ID.goal, errors.goal)}
            {...form.register("goal")}
          />
          <FieldError id={`${ID.goal}-error`}>{errors.goal?.message}</FieldError>
        </div>

        <Controller
          control={form.control}
          name="sports"
          render={({ field }) => (
            <fieldset
              className="flex flex-col gap-1"
              aria-describedby={describedBy(ID.sports, errors.sports)}
            >
              <legend className="mb-1 text-sm font-medium">¿Qué deportes te interesan?</legend>
              {QUESTIONNAIRE_SPORTS.map((sport, index) => (
                <CheckRow
                  key={sport}
                  id={`${ID.sports}-${sport}`}
                  label={SPORT_LABEL[sport]}
                  checked={field.value.includes(sport)}
                  invalid={Boolean(errors.sports)}
                  inputRef={index === 0 ? field.ref : undefined}
                  onChange={(checked) =>
                    field.onChange(toggle<QuestionnaireSport>(field.value, sport, checked))
                  }
                />
              ))}
              <FieldError id={`${ID.sports}-error`}>{errors.sports?.message}</FieldError>
            </fieldset>
          )}
        />

        <Controller
          control={form.control}
          name="level"
          render={({ field }) => (
            <fieldset
              className="flex flex-col gap-1"
              aria-describedby={describedBy(ID.level, errors.level)}
            >
              <legend className="mb-1 text-sm font-medium">¿Cuál es tu nivel?</legend>
              <RadioGroup
                ref={field.ref}
                value={field.value}
                onValueChange={field.onChange}
                aria-invalid={errors.level ? true : undefined}
                className="gap-0"
              >
                {FITNESS_LEVELS.map((level) => (
                  <div key={level} className="flex min-h-11 items-center gap-3">
                    <RadioGroupItem
                      id={`${ID.level}-${level}`}
                      value={level}
                      aria-invalid={errors.level ? true : undefined}
                    />
                    <Label htmlFor={`${ID.level}-${level}`} className="font-normal">
                      {FITNESS_LEVEL_LABEL[level]}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
              <FieldError id={`${ID.level}-error`}>{errors.level?.message}</FieldError>
            </fieldset>
          )}
        />

        <Controller
          control={form.control}
          name="daysAvailable"
          render={({ field }) => (
            <div className="flex flex-col gap-2">
              <Label htmlFor={ID.daysAvailable}>¿Cuántos días a la semana puedes entrenar?</Label>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger
                  id={ID.daysAvailable}
                  ref={field.ref}
                  className="w-full sm:w-48"
                  aria-invalid={errors.daysAvailable ? true : undefined}
                  aria-describedby={describedBy(ID.daysAvailable, errors.daysAvailable)}
                >
                  <SelectValue placeholder="Elige" />
                </SelectTrigger>
                <SelectContent>
                  {DAY_OPTIONS.map((days) => (
                    <SelectItem key={days} value={days}>
                      {days === "1" ? "1 día" : `${days} días`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError id={`${ID.daysAvailable}-error`}>
                {errors.daysAvailable?.message}
              </FieldError>
            </div>
          )}
        />

        <div className="flex flex-col gap-2">
          <Label htmlFor={ID.injuries}>Lesiones o molestias (opcional)</Label>
          <Textarea
            id={ID.injuries}
            rows={3}
            placeholder="Por ejemplo: rodilla derecha"
            aria-invalid={errors.injuries ? true : undefined}
            aria-describedby={describedBy(ID.injuries, errors.injuries, `${ID.injuries}-help`)}
            {...form.register("injuries")}
          />
          <p id={`${ID.injuries}-help`} className="text-muted-foreground text-sm">
            Solo Sam ve esta información.
          </p>
          <FieldError id={`${ID.injuries}-error`}>{errors.injuries?.message}</FieldError>
        </div>

        <Controller
          control={form.control}
          name="equipment"
          render={({ field }) => (
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-1 text-sm font-medium">¿Qué equipo tienes? (opcional)</legend>
              <div className="grid sm:grid-cols-2 sm:gap-x-4">
                {EQUIPMENT_OPTIONS.map((option, index) => (
                  <CheckRow
                    key={option}
                    id={`${ID.equipment}-${index}`}
                    label={option}
                    checked={field.value.includes(option)}
                    onChange={(checked) => {
                      field.onChange(toggle(field.value, option, checked));
                      // El tope de 20 se marca en «Otro equipo»: al desmarcar, se revisa de nuevo.
                      if (form.formState.errors.otherEquipment) void form.trigger("otherEquipment");
                    }}
                  />
                ))}
              </div>
            </fieldset>
          )}
        />

        <div className="flex flex-col gap-2">
          <Label htmlFor={ID.otherEquipment}>Otro equipo (opcional)</Label>
          <Input
            id={ID.otherEquipment}
            placeholder="Por ejemplo: rueda abdominal, step"
            aria-invalid={errors.otherEquipment ? true : undefined}
            aria-describedby={describedBy(
              ID.otherEquipment,
              errors.otherEquipment,
              `${ID.otherEquipment}-help`,
            )}
            {...form.register("otherEquipment")}
          />
          <p id={`${ID.otherEquipment}-help`} className="text-muted-foreground text-sm">
            Sepáralos con comas.
          </p>
          <FieldError id={`${ID.otherEquipment}-error`}>
            {errors.otherEquipment?.message}
          </FieldError>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor={ID.age}>Edad</Label>
          <Input
            id={ID.age}
            inputMode="numeric"
            autoComplete="off"
            className="sm:w-48"
            aria-invalid={errors.age ? true : undefined}
            aria-describedby={describedBy(ID.age, errors.age)}
            {...form.register("age")}
          />
          <FieldError id={`${ID.age}-error`}>{errors.age?.message}</FieldError>
        </div>
      </fieldset>

      {submit.isError ? (
        <FieldError id="cuestionario-error">{submitErrorMessage(submit.error)}</FieldError>
      ) : null}

      <Button
        type="submit"
        size="lg"
        className="w-full sm:w-fit"
        // Tras guardar se va a «Mis planes»: mientras navega, no se envía dos veces.
        disabled={readOnly || submit.isPending || submit.isSuccess}
      >
        {submit.isPending ? (
          <>
            <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
            Enviando…
          </>
        ) : saved ? (
          "Guardar cambios"
        ) : (
          "Enviar cuestionario"
        )}
      </Button>
    </form>
  );

  function focusFirst(invalid: FieldErrors<FormValues>) {
    const first = FIELD_ORDER.find((name) => invalid[name]);
    if (first) form.setFocus(first);
  }
}

function toggle<T>(values: readonly T[], value: T, checked: boolean): T[] {
  return checked
    ? [...values.filter((v) => v !== value), value]
    : values.filter((v) => v !== value);
}

function CheckRow({
  id,
  label,
  checked,
  invalid,
  inputRef,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  invalid?: boolean;
  inputRef?: (element: HTMLButtonElement | null) => void;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex min-h-11 items-center gap-3">
      <Checkbox
        id={id}
        ref={inputRef}
        checked={checked}
        onCheckedChange={(value) => onChange(value === true)}
        aria-invalid={invalid ? true : undefined}
      />
      <Label htmlFor={id} className="font-normal">
        {label}
      </Label>
    </div>
  );
}
