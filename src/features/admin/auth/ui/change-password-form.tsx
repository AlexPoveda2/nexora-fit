"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, LoaderCircle } from "lucide-react";
import { useRef } from "react";
import { useForm } from "react-hook-form";
import { z } from "@/shared/lib/zod";

import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Label } from "@/shared/ui/label";

import { checkPasswordsMatch, NEW_PASSWORD_HELP, newPasswordFields } from "./new-password-schema";
import { PasswordInput } from "./password-input";
import { useChangePassword } from "./use-admin-auth";

export const PASSWORD_CHANGED =
  "Listo: cambiaste tu contraseña. Las demás sesiones del panel se cerraron.";

const schema = z
  .object({
    currentPassword: z.string().min(1, "Escribe tu contraseña actual."),
    ...newPasswordFields,
  })
  .superRefine(checkPasswordsMatch);

type ChangeValues = z.infer<typeof schema>;

/**
 * Cambiar la contraseña dentro del panel (`ADM-3`): la actual, la nueva y su confirmación. La
 * sesión de este dispositivo sigue abierta; las demás se cierran.
 */
export function ChangePasswordForm() {
  const change = useChangePassword();
  const sending = useRef(false);

  const form = useForm<ChangeValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });
  const errors = form.formState.errors;
  const wrongCurrent = change.error instanceof AppError && change.error.code === "WRONG_PASSWORD";
  const currentError =
    errors.currentPassword?.message ?? (wrongCurrent ? errorMessage(change.error) : undefined);
  const newError = errors.newPassword?.message;
  const confirmError = errors.confirmPassword?.message;
  const apiError = change.isError && !wrongCurrent ? errorMessage(change.error) : null;

  const onSubmit = form.handleSubmit(({ currentPassword, newPassword }) => {
    if (sending.current) return;
    sending.current = true;
    change.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => form.reset(),
        onError: (error) => {
          if (error instanceof AppError && error.code === "WRONG_PASSWORD") {
            form.setFocus("currentPassword");
          }
        },
        onSettled: () => {
          sending.current = false;
        },
      },
    );
  });

  function clearResult() {
    if (change.isError || change.isSuccess) change.reset();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex w-full max-w-sm flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="admin-change-current">Contraseña actual</Label>
        <PasswordInput
          id="admin-change-current"
          autoComplete="current-password"
          aria-invalid={currentError ? true : undefined}
          aria-describedby={currentError ? "admin-change-current-error" : undefined}
          {...form.register("currentPassword", { onChange: clearResult })}
        />
        <FieldError id="admin-change-current-error">{currentError}</FieldError>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="admin-change-new">Contraseña nueva</Label>
        <PasswordInput
          id="admin-change-new"
          autoComplete="new-password"
          aria-invalid={newError ? true : undefined}
          aria-describedby={
            newError ? "admin-change-new-help admin-change-new-error" : "admin-change-new-help"
          }
          {...form.register("newPassword", { onChange: clearResult })}
        />
        <p id="admin-change-new-help" className="text-muted-foreground text-sm">
          {NEW_PASSWORD_HELP}
        </p>
        <FieldError id="admin-change-new-error">{newError}</FieldError>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="admin-change-confirm">Repite la contraseña nueva</Label>
        <PasswordInput
          id="admin-change-confirm"
          autoComplete="new-password"
          aria-invalid={confirmError ? true : undefined}
          aria-describedby={confirmError ? "admin-change-confirm-error" : undefined}
          {...form.register("confirmPassword", { onChange: clearResult })}
        />
        <FieldError id="admin-change-confirm-error">{confirmError}</FieldError>
      </div>

      <FieldError id="admin-change-error">{apiError}</FieldError>
      {change.isSuccess ? (
        <p role="status" className="text-success flex items-start gap-2">
          <CircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
          {PASSWORD_CHANGED}
        </p>
      ) : null}

      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={change.isPending}
        aria-describedby={apiError ? "admin-change-error" : undefined}
      >
        {change.isPending ? (
          <>
            <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
            Guardando…
          </>
        ) : (
          "Cambiar contraseña"
        )}
      </Button>
      <p className="text-muted-foreground text-sm">
        Al cambiarla se cierran las demás sesiones del panel con tu correo; esta sigue abierta.
      </p>
    </form>
  );
}
