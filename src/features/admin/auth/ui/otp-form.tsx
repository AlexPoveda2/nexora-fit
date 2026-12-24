"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "@/shared/lib/zod";

import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { ADMIN_LOGIN_PATH } from "@/shared/lib/session-routes";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

import { InvalidOtpFormatError, normalizeOtpCode } from "../domain/otp-code";
import { useVerifyOtp } from "./use-admin-auth";

/** El 401 del código no dice por qué (equivocado, vencido, usado o sin intentos). */
export const OTP_REJECTED =
  "Ese código no sirve. Revisa que esté bien escrito; si venció (dura 10 minutos) o ya lo intentaste varias veces, vuelve a entrar para recibir otro.";

function hasOtpFormat(raw: string): boolean {
  try {
    normalizeOtpCode(raw);
    return true;
  } catch {
    return false;
  }
}

// El formato se revisa aquí con la regla del dominio, antes de enviar: cada intento cuenta y el
// desafío solo admite 5. El caso de uso lo vuelve a revisar.
const schema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Escribe el código que te llegó al correo.")
    .refine(hasOtpFormat, errorMessage(new InvalidOtpFormatError())),
});

type OtpValues = z.infer<typeof schema>;

/** Tras un intento cuya respuesta no llegó, el código pudo quedar usado. */
export const OTP_MAYBE_USED =
  "El intento anterior pudo usar el código aunque no te mostramos la respuesta. Vuelve a entrar para recibir otro.";

function isUncertain(error: unknown): boolean {
  return !(error instanceof AppError) || error.status === 0 || error.status >= 500;
}

function isCodeRejected(error: unknown): boolean {
  return error instanceof AppError && error.code === "INVALID_CODE";
}

/**
 * El código del mes del login del panel (spec OtpForm, `ADM-3`): el primer ingreso del mes en cada
 * dispositivo pide el código de 6 dígitos que llegó al correo después de poner la contraseña. `inputMode="numeric"` y `autoComplete="one-time-code"` para que el celular lo
 * sugiera desde el correo o el SMS.
 */
export function OtpForm({ challengeId }: { challengeId: string }) {
  const verify = useVerifyOtp();
  const sending = useRef(false);
  // Un intento sin respuesta (red o 5xx) pudo gastar el desafío en el servidor.
  const [maybeUsed, setMaybeUsed] = useState(false);

  const form = useForm<OtpValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: { code: "" },
  });

  // El campo recibe el foco al aparecer: llegar aquí es una acción de la persona (puso la
  // contraseña) y lo único que hay que hacer es escribir el código.
  const { setFocus } = form;
  useEffect(() => setFocus("code"), [setFocus]);

  const codeError =
    form.formState.errors.code?.message ??
    (isCodeRejected(verify.error) ? (maybeUsed ? OTP_MAYBE_USED : OTP_REJECTED) : undefined);
  const formError =
    verify.isError && !isCodeRejected(verify.error) ? errorMessage(verify.error) : undefined;

  const onSubmit = form.handleSubmit(({ code }) => {
    if (sending.current) return;
    sending.current = true;
    verify.mutate(
      { challengeId, rawCode: code },
      {
        onError: (error) => {
          if (isUncertain(error)) setMaybeUsed(true);
          if (isCodeRejected(error)) form.setFocus("code");
        },
        onSettled: () => {
          sending.current = false;
        },
      },
    );
  });

  // Tras entrar sigue cargando mientras llega el panel.
  const busy = verify.isPending || verify.isSuccess || form.formState.isSubmitting;

  return (
    <div className="flex flex-col gap-5">
      <p className="text-muted-foreground">
        Es tu primer ingreso del mes en este dispositivo: te enviamos un código de 6 dígitos al
        correo. Escríbelo para entrar.
      </p>
      <form onSubmit={onSubmit} noValidate className="flex w-full flex-col gap-5">
        <div className="flex flex-col gap-2">
          <Label htmlFor="admin-otp-code">Código</Label>
          <Input
            id="admin-otp-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoCorrect="off"
            spellCheck={false}
            placeholder="123456"
            className="h-12 font-mono text-xl tracking-widest"
            aria-invalid={codeError ? true : undefined}
            aria-describedby={codeError ? "admin-otp-help admin-otp-error" : "admin-otp-help"}
            {...form.register("code", {
              onChange: () => {
                if (verify.isError) verify.reset();
              },
            })}
          />
          <p id="admin-otp-help" className="text-muted-foreground text-sm">
            Dura 10 minutos. Revisa también la carpeta de spam.
          </p>
          <FieldError id="admin-otp-error">{codeError}</FieldError>
        </div>

        <FieldError id="admin-otp-form-error">{formError}</FieldError>

        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? (
            <>
              <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
              Entrando…
            </>
          ) : (
            "Entrar al panel"
          )}
        </Button>
      </form>
      <Button asChild variant="link" className="h-11 self-center underline">
        <Link href={ADMIN_LOGIN_PATH}>Volver a entrar</Link>
      </Button>
    </div>
  );
}
