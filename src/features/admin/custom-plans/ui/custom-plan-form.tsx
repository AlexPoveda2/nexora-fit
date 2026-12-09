"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import { useEffect, useRef } from "react";
import { Controller, useForm, type FieldErrors } from "react-hook-form";
import { z } from "@/shared/lib/zod";

import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

import {
  parsePriceCop,
  PLAN_NAME_MAX,
  priceIssue,
  rejectedField,
  type CustomPlan,
  type CustomPlanField,
  type StudentOption,
} from "../domain/custom-plan";

import { StudentPicker } from "./student-picker";
import { useCreateCustomPlan } from "./use-custom-plans";

const schema = z.object({
  student: z.custom<StudentOption | null>().refine(Boolean, "Elige al alumno."),
  name: z
    .string()
    .refine((name) => name.trim() !== "", "Escribe el nombre del plan.")
    .refine(
      (name) => [...name.trim()].length <= PLAN_NAME_MAX,
      `Máximo ${PLAN_NAME_MAX} caracteres.`,
    ),
  price: z.string().superRefine((raw, ctx) => {
    const issue = priceIssue(raw);
    if (issue) ctx.addIssue({ code: "custom", message: issue });
  }),
});

type FormValues = z.infer<typeof schema>;

const ID = {
  student: "personalizado-alumno",
  name: "personalizado-nombre",
  price: "personalizado-precio",
} satisfies Record<keyof FormValues, string>;

const FORM_FIELD: Record<CustomPlanField, keyof FormValues> = {
  keyId: "student",
  name: "name",
  priceCop: "price",
};

/** Qué decir del campo que rechazó la API: texto fijo, nunca el mensaje crudo del servidor. */
const REJECTED_MESSAGE: Record<CustomPlanField, string> = {
  keyId: "Ese alumno ya no existe. Búscalo de nuevo.",
  name: "Revisa el nombre del plan.",
  priceCop: "El precio debe estar entre $ 1.500 y $ 20.000.000.",
};

function submitErrorMessage(error: unknown): string | null {
  // El campo rechazado ya se marca solo: no se repite abajo.
  if (rejectedField(error)) return null;
  if (error instanceof AppError && error.code === "PAYMENT_PROVIDER_UNAVAILABLE") {
    return "Wompi no respondió y no se creó nada. Intenta de nuevo en un momento.";
  }
  return errorMessage(error);
}

/**
 * Formulario de plan personalizado (spec `CustomPlanForm`, TF-53), pensado para el celular de Sam:
 * alumno (buscador), nombre del plan y precio. La API crea el plan, descuenta el crédito del
 * acceso directo y responde con el link de pago.
 */
export function CustomPlanForm({ onCreated }: { onCreated: (plan: CustomPlan) => void }) {
  const create = useCreateCustomPlan();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    // El foco lo pone `onInvalid`: RHF no conoce el buscador y saltaría al nombre.
    shouldFocusError: false,
    defaultValues: { student: null, name: "", price: "" },
  });
  const { errors } = form.formState;
  const studentInput = useRef<HTMLInputElement>(null);

  // La API rechazó un campo (422 `INVALID_CUSTOM_PLAN`): se marca y recibe el foco.
  useEffect(() => {
    const field = rejectedField(create.error);
    if (!field) return;
    form.setError(
      FORM_FIELD[field],
      { message: REJECTED_MESSAGE[field] },
      { shouldFocus: field !== "keyId" },
    );
    // Sin alumno vuelve el buscador, que entra con el foco.
    if (field === "keyId") form.setValue("student", null);
  }, [create.error, form]);

  const onSubmit = form.handleSubmit(
    ({ student, name, price }) =>
      create.mutate(
        { keyId: student!.keyId, name, priceCop: parsePriceCop(price)! },
        { onSuccess: onCreated },
      ),
    (invalid: FieldErrors<FormValues>) => {
      // El foco va al primer campo con error (UX.md); el alumno es un buscador, no un registro.
      if (invalid.student) studentInput.current?.focus();
      else if (invalid.name) form.setFocus("name");
      else if (invalid.price) form.setFocus("price");
    },
  );

  const submitError = create.isError ? submitErrorMessage(create.error) : null;

  return (
    <form onSubmit={onSubmit} noValidate className="flex w-full max-w-md flex-col gap-5">
      <Controller
        control={form.control}
        name="student"
        render={({ field }) => (
          <div className="flex flex-col gap-2">
            {/* El buscador se nombra solo («Alumno»): este texto es lo que se ve. */}
            <Label aria-hidden>Alumno</Label>
            <StudentPicker
              value={field.value}
              label="Alumno"
              inputRef={studentInput}
              onChange={(student) => {
                if (student) {
                  field.onChange(student);
                  form.clearErrors("student");
                } else {
                  // «Cambiar» no es un error todavía: se valida al enviar.
                  form.setValue("student", null);
                }
              }}
              errorId={`${ID.student}-error`}
              invalid={Boolean(errors.student)}
            />
            <FieldError id={`${ID.student}-error`}>{errors.student?.message}</FieldError>
          </div>
        )}
      />

      <div className="flex flex-col gap-2">
        <Label htmlFor={ID.name}>Nombre del plan</Label>
        <Input
          id={ID.name}
          autoComplete="off"
          placeholder="Calistenia + Running para Laura"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? `${ID.name}-error` : undefined}
          {...form.register("name")}
        />
        <FieldError id={`${ID.name}-error`}>{errors.name?.message}</FieldError>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={ID.price}>Precio (COP)</Label>
        <Input
          id={ID.price}
          inputMode="numeric"
          autoComplete="off"
          placeholder="400.000"
          aria-invalid={errors.price ? true : undefined}
          aria-describedby={
            errors.price ? `${ID.price}-help ${ID.price}-error` : `${ID.price}-help`
          }
          {...form.register("price")}
        />
        <p id={`${ID.price}-help`} className="text-muted-foreground text-sm">
          Si el alumno pagó el acceso directo en los últimos 30 días, se descuenta solo, salvo que
          ya lo tenga reservado otro link sin pagar.
        </p>
        <FieldError id={`${ID.price}-error`}>{errors.price?.message}</FieldError>
      </div>

      {submitError ? <FieldError id="personalizado-error">{submitError}</FieldError> : null}

      {/* Uno de los dos rojos del panel (VISUAL.md, «Reglas del rojo»). */}
      <Button
        type="submit"
        variant="cta"
        size="lg"
        className="w-full"
        disabled={create.isPending || create.isSuccess}
      >
        {create.isPending ? (
          <>
            <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
            Generando el link…
          </>
        ) : (
          "Generar link de pago"
        )}
      </Button>
    </form>
  );
}
