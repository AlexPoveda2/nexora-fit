"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, LoaderCircle } from "lucide-react";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "@/shared/lib/zod";

import { useContainer } from "@/core/use-container";
import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { Button } from "@/shared/ui/button";
import { Captcha } from "@/shared/ui/captcha";
import { FieldError } from "@/shared/ui/field-error";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

import { useRequestLogin } from "./use-admin-auth";

/** Siempre la misma confirmación, sea o no un correo de admin (endpoints §10.1). */
export const LOGIN_CONFIRMATION = "Si el correo está autorizado, te llegará un enlace para entrar.";

const EMAIL_INVALID = "Revisa el correo: parece incompleto.";

const schema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Escribe tu correo.")
    .max(254, EMAIL_INVALID)
    .pipe(z.email(EMAIL_INVALID)),
});

type LoginValues = z.infer<typeof schema>;

/**
 * Paso 1 del login del panel (spec LoginForm): correo, `Captcha` y «Enviarme el enlace». Al
 * enviarse muestra siempre la misma confirmación, para no revelar qué correos son de admin.
 */
export function LoginForm() {
  const { captcha } = useContainer();
  const login = useRequestLogin();
  // Ref y no estado: se lee y se vacía al enviar, así un doble toque no reutiliza el token.
  const captchaToken = useRef<string | null>(null);
  const sending = useRef(false);
  // Un token de Turnstile sirve para una sola petición: tras cada intento se monta otro captcha.
  const [captchaKey, setCaptchaKey] = useState(0);
  const [captchaMissing, setCaptchaMissing] = useState(false);

  const form = useForm<LoginValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    // Al escribir y no al salir del campo, como en los demás formularios (issue #127).
    reValidateMode: "onChange",
    defaultValues: { email: "" },
  });
  const emailError = form.formState.errors.email?.message;

  const onSubmit = form.handleSubmit(({ email }) => {
    if (sending.current) return;
    const token = captchaToken.current;
    if (!token) {
      setCaptchaMissing(true);
      return;
    }
    captchaToken.current = null;
    sending.current = true;
    setCaptchaMissing(false);
    login.mutate(
      { email, captchaToken: token },
      {
        onError: (error) => {
          if (error instanceof AppError && error.code === "VALIDATION_ERROR") {
            login.reset();
            form.setError("email", { message: EMAIL_INVALID }, { shouldFocus: true });
          }
        },
        onSettled: () => {
          sending.current = false;
          setCaptchaKey((key) => key + 1);
        },
      },
    );
  });

  function handleTokenChange(token: string | null) {
    captchaToken.current = token;
    if (token) setCaptchaMissing(false);
  }

  if (login.isSuccess) {
    return (
      <div className="flex flex-col gap-3">
        <p role="status" className="text-success flex items-start gap-2">
          <CircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
          {LOGIN_CONFIRMATION}
        </p>
        <p className="text-muted-foreground text-sm">
          Ábrelo en el dispositivo donde vas a usar el panel. Dura 30 minutos; revisa también la
          carpeta de spam.
        </p>
      </div>
    );
  }

  const busy = login.isPending || form.formState.isSubmitting;
  const apiError = login.isError ? errorMessage(login.error) : null;
  const buttonDescribedBy =
    [captchaMissing && "admin-login-captcha-error", apiError && "admin-login-error"]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <form onSubmit={onSubmit} noValidate className="flex w-full flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="admin-login-email">Correo</Label>
        <Input
          id="admin-login-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="tu@correo.com"
          aria-invalid={emailError ? true : undefined}
          aria-describedby={
            emailError ? "admin-login-email-help admin-login-email-error" : "admin-login-email-help"
          }
          {...form.register("email", {
            onChange: () => {
              if (login.isError) login.reset();
            },
          })}
        />
        <p id="admin-login-email-help" className="text-muted-foreground text-sm">
          Te enviamos un enlace para entrar y después un código de 6 dígitos.
        </p>
        <FieldError id="admin-login-email-error">{emailError}</FieldError>
      </div>

      <div className="flex flex-col gap-2">
        <Captcha key={captchaKey} provider={captcha} onTokenChange={handleTokenChange} />
        <FieldError id="admin-login-captcha-error">
          {captchaMissing ? "Completa la verificación de seguridad para continuar." : null}
        </FieldError>
      </div>

      <FieldError id="admin-login-error">{apiError}</FieldError>

      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={busy}
        aria-describedby={buttonDescribedBy}
      >
        {login.isPending ? (
          <>
            <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
            Enviando…
          </>
        ) : (
          "Enviarme el enlace"
        )}
      </Button>
    </form>
  );
}
