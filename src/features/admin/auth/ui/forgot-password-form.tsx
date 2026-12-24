"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "@/shared/lib/zod";

import { useContainer } from "@/core/use-container";
import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { ADMIN_LOGIN_PATH } from "@/shared/lib/session-routes";
import { Button } from "@/shared/ui/button";
import { Captcha } from "@/shared/ui/captcha";
import { FieldError } from "@/shared/ui/field-error";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

import { EMAIL_INVALID, emailField } from "./login-form";
import { useRequestPasswordLink } from "./use-admin-auth";

/** Siempre la misma confirmación, sea o no un correo de admin (endpoints §10.1). */
export const PASSWORD_LINK_CONFIRMATION =
  "Si el correo está autorizado, te llegará un enlace para crear tu contraseña.";

const schema = z.object({ email: emailField });

type ForgotValues = z.infer<typeof schema>;

/**
 * «¿Olvidaste tu contraseña?», que también sirve para crearla la primera vez: correo, `Captcha` y
 * «Enviarme el enlace». Al enviarse muestra siempre la misma confirmación, para no revelar qué
 * correos son de admin.
 */
export function ForgotPasswordForm() {
  const { captcha } = useContainer();
  const request = useRequestPasswordLink();
  const captchaToken = useRef<string | null>(null);
  const sending = useRef(false);
  const [captchaKey, setCaptchaKey] = useState(0);
  const [captchaMissing, setCaptchaMissing] = useState(false);

  const form = useForm<ForgotValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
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
    request.mutate(
      { email, captchaToken: token },
      {
        onError: (error) => {
          if (error instanceof AppError && error.code === "VALIDATION_ERROR") {
            request.reset();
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

  if (request.isSuccess) {
    return (
      <div className="flex flex-col gap-3">
        <p role="status" className="text-success flex items-start gap-2">
          <CircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
          {PASSWORD_LINK_CONFIRMATION}
        </p>
        <p className="text-muted-foreground text-sm">
          Ábrelo en el dispositivo donde vas a usar el panel: al guardar la contraseña entras de una
          vez. Dura 30 minutos; revisa también la carpeta de spam.
        </p>
      </div>
    );
  }

  const busy = request.isPending || form.formState.isSubmitting;
  const apiError = request.isError ? errorMessage(request.error) : null;
  const buttonDescribedBy =
    [captchaMissing && "admin-forgot-captcha-error", apiError && "admin-forgot-error"]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div className="flex flex-col gap-5">
      <p className="text-muted-foreground">
        Te enviamos un enlace al correo para crear una contraseña nueva. Sirve también si es tu
        primera vez en el panel.
      </p>
      <form onSubmit={onSubmit} noValidate className="flex w-full flex-col gap-5">
        <div className="flex flex-col gap-2">
          <Label htmlFor="admin-forgot-email">Correo</Label>
          <Input
            id="admin-forgot-email"
            type="email"
            inputMode="email"
            autoComplete="username"
            placeholder="tu@correo.com"
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? "admin-forgot-email-error" : undefined}
            {...form.register("email", {
              onChange: () => {
                if (request.isError) request.reset();
              },
            })}
          />
          <FieldError id="admin-forgot-email-error">{emailError}</FieldError>
        </div>

        <div className="flex flex-col gap-2">
          <Captcha key={captchaKey} provider={captcha} onTokenChange={handleTokenChange} />
          <FieldError id="admin-forgot-captcha-error">
            {captchaMissing ? "Completa la verificación de seguridad para continuar." : null}
          </FieldError>
        </div>

        <FieldError id="admin-forgot-error">{apiError}</FieldError>

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={busy}
          aria-describedby={buttonDescribedBy}
        >
          {request.isPending ? (
            <>
              <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
              Enviando…
            </>
          ) : (
            "Enviarme el enlace"
          )}
        </Button>
      </form>
      <Button asChild variant="link" className="h-11 self-center underline">
        <Link href={ADMIN_LOGIN_PATH}>Volver a entrar</Link>
      </Button>
    </div>
  );
}
