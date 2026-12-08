"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useContainer } from "@/core/use-container";
import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { Button } from "@/shared/ui/button";
import { Captcha } from "@/shared/ui/captcha";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

import { InvalidAccessCodeFormatError, normalizeAccessCode } from "../domain/access-code";
import { useRedeemCode } from "./use-redeem-code";

function hasCodeFormat(raw: string): boolean {
  try {
    normalizeAccessCode(raw);
    return true;
  } catch {
    return false;
  }
}

// El formato se revisa aquí con la regla del dominio, antes de enviar: así un error de tipeo no
// pasa por la mutación (ni muestra «Entrando…») ni gasta el token de un captcha ya resuelto. El
// caso de uso lo vuelve a revisar por si alguien lo llama sin este formulario.
const schema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Escribe tu código de acceso.")
    .refine(hasCodeFormat, errorMessage(new InvalidAccessCodeFormatError())),
});

type RedeemValues = z.infer<typeof schema>;

/** Errores que son del código escrito: van debajo del campo, no al pie del formulario. */
const CODE_ERRORS = new Set(["INVALID_CODE", "INVALID_CODE_FORMAT"]);

function isCodeError(error: unknown): boolean {
  return error instanceof AppError && CODE_ERRORS.has(error.code);
}

function isCaptchaRequired(error: unknown): boolean {
  return error instanceof AppError && error.code === "CAPTCHA_REQUIRED";
}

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
 * «Entra con tu código» (spec RedeemForm, «Formularios» de UX.md). El captcha solo aparece cuando
 * la API lo pide (`CAPTCHA_REQUIRED`, desde el 5.º fallo desde la misma IP) y desde ahí se queda:
 * cada intento necesita un token nuevo (planeación §5.6, guía front §9.3).
 */
export function RedeemForm() {
  const { captcha } = useContainer();
  const redeem = useRedeemCode();
  const [captchaRequired, setCaptchaRequired] = useState(false);
  // Ref y no estado: se lee y se vacía al enviar, así un doble toque no reutiliza el token.
  const captchaToken = useRef<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);

  const form = useForm<RedeemValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    // Tras el primer intento se revalida al escribir y no al salir del campo (UX.md dice «al
    // salir»): con un solo campo, salir es tocar «Entrar». Si el error se fuera en ese momento,
    // el botón subiría bajo el dedo y el toque se perdería.
    reValidateMode: "onChange",
    defaultValues: { code: "" },
  });

  const codeError =
    form.formState.errors.code?.message ??
    (isCodeError(redeem.error) ? errorMessage(redeem.error) : undefined);
  // CAPTCHA_REQUIRED no es un error para la persona: se explica junto al captcha.
  const formError =
    redeem.isError && !isCodeError(redeem.error) && !isCaptchaRequired(redeem.error)
      ? errorMessage(redeem.error)
      : undefined;

  const onSubmit = form.handleSubmit(({ code }) => {
    // Sin token también se envía: la API deja entrar con un código correcto aunque haya pedido
    // captcha (solo lo exige para seguir fallando). Así, si Turnstile no carga (un bloqueador),
    // quien tiene su código no queda por fuera; con uno equivocado la API vuelve a pedir captcha.
    const token = captchaToken.current;
    captchaToken.current = null;
    redeem.mutate(
      { rawCode: code, captchaToken: token ?? undefined },
      {
        onError: (error) => {
          if (isCaptchaRequired(error)) setCaptchaRequired(true);
          if (isCodeError(error)) form.setFocus("code");
        },
        // El token ya se gastó en este intento: se monta un captcha nuevo para el siguiente.
        onSettled: () => {
          if (token) setCaptchaKey((key) => key + 1);
        },
      },
    );
  });

  function handleTokenChange(token: string | null) {
    captchaToken.current = token;
  }

  // Tras entrar, sigue cargando mientras el router cambia de página. `isSubmitting` cubre el
  // instante en que Zod valida y la mutación aún no empezó: un doble toque no envía dos veces
  // (cada fallo cuenta para el captcha y cada acierto abre un dispositivo).
  const busy = redeem.isPending || redeem.isSuccess;

  return (
    <form onSubmit={onSubmit} noValidate className="flex w-full flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="redeem-code">Código de acceso</Label>
        <Input
          id="redeem-code"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          placeholder="NXF-XXXX-XXXX"
          className="h-12 font-mono text-xl tracking-widest uppercase"
          aria-invalid={codeError ? true : undefined}
          aria-describedby={codeError ? "redeem-code-help redeem-code-error" : "redeem-code-help"}
          {...form.register("code", {
            // Un error de la API sobre el código se va en cuanto la persona lo corrige.
            onChange: () => {
              if (isCodeError(redeem.error)) redeem.reset();
            },
          })}
        />
        <p id="redeem-code-help" className="text-muted-foreground text-sm">
          Está en el correo de tu compra. Puedes escribirlo con o sin guiones.
        </p>
        <FieldError id="redeem-code-error">{codeError}</FieldError>
      </div>

      {captchaRequired ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm">{errorMessage(new AppError("CAPTCHA_REQUIRED", 403))}</p>
          <Captcha key={captchaKey} provider={captcha} onTokenChange={handleTokenChange} />
        </div>
      ) : null}

      <FieldError id="redeem-error">{formError}</FieldError>

      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={busy || form.formState.isSubmitting}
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
  );
}
