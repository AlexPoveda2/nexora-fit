"use client";

import { LoaderCircle, LockOpen } from "lucide-react";
import { useState } from "react";

import { errorMessage } from "@/shared/lib/error-messages";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/shared/ui/alert-dialog";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";

import type { CustomPlan } from "../domain/custom-plan";

import { isNothingToAuthorize, useAuthorizeCustomPlan } from "./use-custom-plans";

/**
 * «Autorizar acceso» con confirmación (politicas.md `PER-3`, `PER-4`, `ADM-5`): habilitar el plan
 * empieza el mes del alumno y le manda un correo, así que se confirma (UX.md: lo que afecta al
 * alumno se confirma). El diálogo sigue abierto mientras se guarda; un error queda en él, salvo
 * `NOTHING_TO_AUTHORIZE`, que se avisa aparte (el plan ya cambió y el diálogo no sirve). Los avisos
 * de éxito y de ese 409 los da `useAuthorizeCustomPlan`.
 */
export function AuthorizeAccessButton({
  plan,
  className,
}: {
  plan: Pick<CustomPlan, "id" | "name" | "student">;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const authorize = useAuthorizeCustomPlan();
  const student = plan.student?.name ?? "El alumno";

  function confirm() {
    authorize.mutate(plan.id, {
      onSuccess: () => setOpen(false),
      onError: (error) => {
        if (isNothingToAuthorize(error)) setOpen(false);
      },
    });
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (authorize.isPending) return;
        if (next) authorize.reset();
        setOpen(next);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button type="button" className={className}>
          <LockOpen aria-hidden />
          Autorizar acceso<span className="sr-only"> a {plan.name}</span>
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Autorizar el acceso a {plan.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            {student} puede entrar desde ahora y su mes empieza hoy. Le avisamos por correo. Hazlo
            cuando la rutina esté lista.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <FieldError id={`autorizar-${plan.id}-error`}>
          {authorize.isError ? errorMessage(authorize.error) : null}
        </FieldError>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={authorize.isPending}>Volver</AlertDialogCancel>
          {/* Button, no AlertDialogAction: el diálogo sigue abierto mientras se guarda. */}
          <Button onClick={confirm} disabled={authorize.isPending}>
            {authorize.isPending ? (
              <>
                <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
                Autorizando…
              </>
            ) : (
              "Autorizar acceso"
            )}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
