"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "@/shared/lib/zod";

import { useContainer } from "@/core/use-container";
import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { ADMIN_PASSWORD_PATH } from "@/shared/lib/session-routes";
import { Button } from "@/shared/ui/button";
import { Captcha } from "@/shared/ui/captcha";
import { FieldError } from "@/shared/ui/field-error";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

import { PasswordInput } from "./password-input";
import { useLogin } from "./use-admin-auth";

export const EMAIL_INVALID = "Revisa el correo: parece incompleto.";

export const emailField = z
  .string()
  .trim()
  .min(1, "Escribe tu correo.")
  .max(254, EMAIL_INVALID)
  .pipe(z.email(EMAIL_INVALID));

const schema = z.object({
  email: emailField,
  // Sin regla de largo aquí: la contraseña es la que ya tiene, y el error de la API no dice si
  // falló el correo o la contraseña.
  password: z.string().min(1, "Escribe tu contraseña."),
});

type LoginValues = z.infer<typeof schema>;

/**
 * Entrar al panel (politicas.md `ADM-3`): correo, contraseña, `Captcha` y «Entrar». El primer
 * ingreso del mes en este dispositivo sigue en el paso del código (`/admin/login?desafio=…`).
 */
export function LoginForm() {
  const { captcha } = useContainer();
  const login = useLogin();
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
    defaultValues: { email: "", password: "" },
  });
  const emailError = form.formState.errors.email?.message;
  const passwordError = form.formState.errors.password?.message;

  const onSubmit = form.handleSubmit(({ email, password }) => {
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
      { email, password, captchaToken: token },
      {
        onError: (error) => {
          if (error instanceof AppError && error.code === "VALIDATION_ERROR") {
            login.reset();
            form.setError("email", { message: EMAIL_INVALID }, { shouldFocus: true });
          } else if (error instanceof AppError && error.code === "INVALID_CREDENTIALS") {
            form.setFocus("password");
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

  function clearApiError() {
    if (login.isError) login.reset();
  }

  // Tras entrar sigue cargando mientras llega el panel o el paso del código.
  const busy = login.isPending || login.isSuccess || form.formState.isSubmitting;
  const apiError = login.isError ? errorMessage(login.error) : null;
  const buttonDescribedBy =
    [captchaMissing && "admin-login-captcha-error", apiError && "admin-login-error"]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={onSubmit} noValidate className="flex w-full flex-col gap-5">
        <div className="flex flex-col gap-2">
          <Label htmlFor="admin-login-email">Correo</Label>
          <Input
            id="admin-login-email"
            type="email"
            inputMode="email"
            autoComplete="username"
            placeholder="tu@correo.com"
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? "admin-login-email-error" : undefined}
            {...form.register("email", { onChange: clearApiError })}
          />
          <FieldError id="admin-login-email-error">{emailError}</FieldError>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="admin-login-password">Contraseña</Label>
          <PasswordInput
            id="admin-login-password"
            autoComplete="current-password"
            aria-invalid={passwordError ? true : undefined}
            aria-describedby={passwordError ? "admin-login-password-error" : undefined}
            {...form.register("password", { onChange: clearApiError })}
          />
          <FieldError id="admin-login-password-error">{passwordError}</FieldError>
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
          {busy ? (
            <>
              <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
              Entrando…
            </>
          ) : (
            "Entrar"
          )}
        </Button>
      </form>
      <div className="flex flex-col items-center gap-1 text-center">
        <Button asChild variant="link" className="h-11 underline">
          <Link href={ADMIN_PASSWORD_PATH}>¿Olvidaste tu contraseña?</Link>
        </Button>
        <p className="text-muted-foreground text-sm">
          ¿Es tu primera vez? Por ahí también creas tu contraseña.
        </p>
      </div>
    </div>
  );
}
