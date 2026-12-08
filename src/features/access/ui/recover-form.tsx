"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useContainer } from "@/core/use-container";
import { errorMessage } from "@/shared/lib/error-messages";
import { Button } from "@/shared/ui/button";
import { Captcha } from "@/shared/ui/captcha";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

import { useRecoverAccess } from "./use-recover-access";

/** Siempre la misma confirmación, exista o no el correo (spec RecoverForm, planeación §5.6). */
export const RECOVER_CONFIRMATION =
  "Si el correo tiene compras, te llegará un mensaje en unos minutos.";

const schema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Escribe el correo con el que compraste.")
    .pipe(z.email("Revisa el correo: parece incompleto.")),
});

type RecoverValues = z.infer<typeof schema>;

function FieldError({ id, children }: { id: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="text-danger flex items-start gap-1.5 text-sm">
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      {children}
    </p>
  );
}

/**
 * «¿Perdiste tu código?» (spec RecoverForm): correo, `Captcha` y «Enviarme el código». Al
 * enviarse muestra siempre el mismo mensaje en `success`, para no revelar quién compró.
 */
export function RecoverForm() {
  const { captcha } = useContainer();
  const recover = useRecoverAccess();
  // Ref y no estado: se lee y se vacía al enviar, así un doble toque no reutiliza el token.
  const captchaToken = useRef<string | null>(null);
  // Un token de Turnstile sirve para una sola petición: tras cada intento se monta otro captcha.
  const [captchaKey, setCaptchaKey] = useState(0);
  const [captchaMissing, setCaptchaMissing] = useState(false);

  const form = useForm<RecoverValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    // Al escribir y no al salir del campo: salir es tocar el botón, y si el error se fuera en
    // ese instante el botón subiría bajo el dedo y el toque se perdería (issue #127).
    reValidateMode: "onChange",
    defaultValues: { email: "" },
  });
  const emailError = form.formState.errors.email?.message;

  const onSubmit = form.handleSubmit(({ email }) => {
    const token = captchaToken.current;
    // A diferencia de /access/redeem, aquí la API no hace nada sin captcha.
    if (!token) {
      setCaptchaMissing(true);
      return;
    }
    captchaToken.current = null;
    setCaptchaMissing(false);
    recover.mutate(
      { email, captchaToken: token },
      { onSettled: () => setCaptchaKey((key) => key + 1) },
    );
  });

  function handleTokenChange(token: string | null) {
    captchaToken.current = token;
    if (token) setCaptchaMissing(false);
  }

  if (recover.isSuccess) {
    return (
      <div className="flex flex-col gap-5">
        <p role="status" className="text-success flex items-start gap-2">
          <CircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
          {RECOVER_CONFIRMATION}
        </p>
        <p className="text-muted-foreground text-sm">
          Revisa también la carpeta de spam. El enlace para entrar dura 30 minutos.
        </p>
      </div>
    );
  }

  const busy = recover.isPending || form.formState.isSubmitting;

  return (
    <form onSubmit={onSubmit} noValidate className="flex w-full flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="recover-email">Correo</Label>
        <Input
          id="recover-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="tu@correo.com"
          aria-invalid={emailError ? true : undefined}
          aria-describedby={
            emailError ? "recover-email-help recover-email-error" : "recover-email-help"
          }
          {...form.register("email")}
        />
        <p id="recover-email-help" className="text-muted-foreground text-sm">
          El mismo con el que compraste. Te enviamos tu código y un enlace para entrar.
        </p>
        <FieldError id="recover-email-error">{emailError}</FieldError>
      </div>

      <div className="flex flex-col gap-2">
        <Captcha key={captchaKey} provider={captcha} onTokenChange={handleTokenChange} />
        <FieldError id="recover-captcha-error">
          {captchaMissing ? "Completa la verificación de seguridad para continuar." : null}
        </FieldError>
      </div>

      <FieldError id="recover-error">
        {recover.isError ? errorMessage(recover.error) : null}
      </FieldError>

      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {recover.isPending ? (
          <>
            <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
            Enviando…
          </>
        ) : (
          "Enviarme el código"
        )}
      </Button>
    </form>
  );
}
