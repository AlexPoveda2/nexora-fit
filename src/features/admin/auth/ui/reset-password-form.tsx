"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { z } from "@/shared/lib/zod";

import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Label } from "@/shared/ui/label";

import { checkPasswordsMatch, NEW_PASSWORD_HELP, newPasswordFields } from "./new-password-schema";
import { PasswordInput } from "./password-input";
import { useResetPassword } from "./use-admin-auth";

const schema = z.object(newPasswordFields).superRefine(checkPasswordsMatch);

type ResetValues = z.infer<typeof schema>;

/** El enlace venció, se usó o no existe: no sirve reintentar con el mismo. */
export function isLinkRejected(error: unknown): boolean {
  return error instanceof AppError && error.code === "INVALID_TOKEN";
}

/**
 * `/admin/contrasena?token=…`: la contraseña nueva y su confirmación. Al guardarla la API cierra
 * las demás sesiones, abre esta y marca el dispositivo del mes, así que se entra al panel de una.
 * `onLinkRejected` avisa que el enlace ya no sirve, para ofrecer pedir otro.
 */
export function ResetPasswordForm({
  token,
  onLinkRejected,
}: {
  token: string;
  onLinkRejected: () => void;
}) {
  const reset = useResetPassword();
  const sending = useRef(false);

  const form = useForm<ResetValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: { newPassword: "", confirmPassword: "" },
  });
  const { setFocus } = form;
  // Llegar aquí es abrir el enlace del correo: lo único que hay que hacer es escribirla.
  useEffect(() => setFocus("newPassword"), [setFocus]);

  const newError = form.formState.errors.newPassword?.message;
  const confirmError = form.formState.errors.confirmPassword?.message;

  const onSubmit = form.handleSubmit(({ newPassword }) => {
    if (sending.current) return;
    sending.current = true;
    reset.mutate(
      { token, password: newPassword },
      {
        onError: (error) => {
          if (isLinkRejected(error)) onLinkRejected();
        },
        onSettled: () => {
          sending.current = false;
        },
      },
    );
  });

  const busy = reset.isPending || reset.isSuccess || form.formState.isSubmitting;
  const apiError = reset.isError ? errorMessage(reset.error) : null;

  return (
    <form onSubmit={onSubmit} noValidate className="flex w-full flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="admin-reset-new">Contraseña nueva</Label>
        <PasswordInput
          id="admin-reset-new"
          autoComplete="new-password"
          aria-invalid={newError ? true : undefined}
          aria-describedby={
            newError ? "admin-reset-new-help admin-reset-new-error" : "admin-reset-new-help"
          }
          {...form.register("newPassword", {
            onChange: () => {
              if (reset.isError) reset.reset();
            },
          })}
        />
        <p id="admin-reset-new-help" className="text-muted-foreground text-sm">
          {NEW_PASSWORD_HELP}
        </p>
        <FieldError id="admin-reset-new-error">{newError}</FieldError>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="admin-reset-confirm">Repite la contraseña</Label>
        <PasswordInput
          id="admin-reset-confirm"
          autoComplete="new-password"
          aria-invalid={confirmError ? true : undefined}
          aria-describedby={confirmError ? "admin-reset-confirm-error" : undefined}
          {...form.register("confirmPassword")}
        />
        <FieldError id="admin-reset-confirm-error">{confirmError}</FieldError>
      </div>

      <FieldError id="admin-reset-error">{apiError}</FieldError>

      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={busy}
        aria-describedby={apiError ? "admin-reset-error" : undefined}
      >
        {busy ? (
          <>
            <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
            Guardando…
          </>
        ) : (
          "Guardar y entrar"
        )}
      </Button>
      <p className="text-muted-foreground text-sm">
        Al guardarla se cierran las demás sesiones del panel con tu correo.
      </p>
    </form>
  );
}
