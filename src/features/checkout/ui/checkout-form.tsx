"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, Lock } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "@/shared/lib/zod";

import { useContainer } from "@/core/use-container";
import { AppError } from "@/shared/domain/errors";
import type { PurchaseLevel } from "@/shared/domain/purchase-levels";
import { errorMessage } from "@/shared/lib/error-messages";
import { formatCop } from "@/shared/lib/format-cop";
import { Button } from "@/shared/ui/button";
import { Captcha } from "@/shared/ui/captcha";
import { Checkbox } from "@/shared/ui/checkbox";
import { FieldError } from "@/shared/ui/field-error";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { toast } from "sonner";

import { isValidWhatsapp } from "../domain/checkout-form";
import type { SessionStudent } from "../domain/quote";
import { rememberSessionPurchase } from "./session-purchase";
import { useEndSession } from "./use-end-session";
import { useStartCheckout } from "./use-start-checkout";

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Escribe tu nombre.")
    .min(2, "Escribe tu nombre completo.")
    .max(120, "El nombre es muy largo."),
  email: z
    .string()
    .trim()
    .min(1, "Escribe tu correo: ahí te llega el código de acceso.")
    .pipe(z.email("Revisa el correo: parece incompleto.")),
  whatsapp: z
    .string()
    .refine(
      isValidWhatsapp,
      "Escribe un celular de Colombia (por ejemplo 300 123 4567) o déjalo vacío.",
    ),
  terms: z.boolean().refine((accepted) => accepted, "Acepta los términos para continuar."),
});

type CheckoutValues = z.infer<typeof schema>;

/**
 * Con sesión, el correo queda fijo: esta es la salida para comprar con otro (un regalo, un celular
 * compartido). Cierra la sesión y recarga el checkout como visitante; con crédito avisa que sin la
 * sesión no se descuenta lo ya pagado. Directo y sin confirmar, como «Cerrar sesión» en «Mis
 * planes»: se vuelve a entrar con el código.
 */
function OtherEmailLink({
  hasCredit,
  endSession,
  paying,
}: {
  hasCredit: boolean;
  endSession: ReturnType<typeof useEndSession>;
  /** Mientras se abre el pago no se cierra la sesión: la orden ya reservó el crédito con ella. */
  paying: boolean;
}) {
  const busy = endSession.isPending || endSession.isSuccess;

  return (
    <div className="text-muted-foreground flex flex-wrap items-center gap-x-1 text-sm">
      <span>
        ¿Comprar con otro correo?
        {hasCredit ? " Sin tu sesión no se descuenta lo ya pagado." : null}
      </span>
      <Button
        type="button"
        variant="link"
        className="h-11 px-0 underline"
        disabled={busy || paying}
        onClick={() =>
          endSession.mutate(undefined, { onError: (error) => toast.error(errorMessage(error)) })
        }
      >
        {busy ? "Cerrando sesión…" : "Cerrar sesión"}
      </Button>
    </div>
  );
}

function LegalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="underline underline-offset-4 hover:no-underline"
    >
      {children}
    </Link>
  );
}

/**
 * Formulario de checkout (spec CheckoutForm de COMPONENTES.md, «Formularios» de UX.md): una
 * columna con nombre, correo, WhatsApp (opcional), términos, captcha y el botón de pago a todo el
 * ancho. Se valida al enviar y, después del primer intento, al escribir en cada campo.
 */
export function CheckoutForm({
  productSlug,
  months = null,
  level = null,
  accessDays,
  totalCop,
  student = null,
  hasCredit = false,
  priceState = "ready",
}: {
  productSlug: string;
  /** La duración cotizada: con ella se crea la orden. `null` si el producto no tiene duraciones. */
  months?: number | null;
  /** El nivel cotizado: con él se crea la orden. `null` si el producto no tiene niveles. */
  level?: PurchaseLevel | null;
  /** Los días de esa duración: una orden pendiente de otra duración no se reabre. */
  accessDays: number;
  totalCop: number;
  /**
   * `updating`: llega la cotización de otra duración y el total que se ve todavía no es el suyo;
   * `failed`: no se pudo cotizar. En los dos no se paga.
   */
  priceState?: "ready" | "updating" | "failed";
  /** El alumno con sesión: su correo queda fijo para que la compra (y el crédito) sea suya. */
  student?: SessionStudent | null;
  hasCredit?: boolean;
}) {
  const { captcha } = useContainer();
  const priceReady = priceState === "ready";
  const startCheckout = useStartCheckout();
  const endSession = useEndSession();
  // Cerrando la sesión no se paga: la página está por recargarse como visitante.
  const leaving = endSession.isPending || endSession.isSuccess;
  // Ref y no estado: se lee y se vacía en el mismo instante del envío, así un doble toque no
  // manda dos órdenes con el mismo token (sirve para una sola petición).
  const captchaToken = useRef<string | null>(null);
  // Un token de Turnstile sirve para una sola petición: tras cada intento se monta otro captcha.
  const [captchaKey, setCaptchaKey] = useState(0);
  const [captchaMissing, setCaptchaMissing] = useState(false);
  // Evita que un doble toque abra dos Widgets (o cree dos órdenes) antes de que el botón se
  // deshabilite.
  const inFlight = useRef(false);
  // Monto (en centavos, el del Widget) del pago pendiente que se retomó, si no es el total que se
  // ve: la orden tiene reservado el crédito y la cotización ya no lo descuenta.
  const [resumedCents, setResumedCents] = useState<number | null>(null);

  const form = useForm<CheckoutValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    // Tras el primer intento se revalida al escribir y no al salir del campo (UX.md dice «al
    // salir»): al tocar «Pagar», el último campo pierde el foco; si su error se fuera en ese
    // instante, el botón subiría bajo el dedo y el toque se perdería (issue #127). Igual que en
    // RedeemForm y RecoverForm.
    reValidateMode: "onChange",
    defaultValues: {
      name: student?.name ?? "",
      email: student?.email ?? "",
      whatsapp: "",
      terms: false,
    },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    if (inFlight.current || !priceReady) return;
    const order = {
      productSlug,
      months,
      level,
      accessDays,
      name: values.name,
      email: values.email,
      whatsapp: values.whatsapp,
    };
    // Antes de crear otra orden, el caso de uso reabre la que se cerró sin pagar en esta página o
    // la pendiente de este navegador (tras recargar, #168). Sin token y sin orden que reabrir,
    // falla con CAPTCHA_REQUIRED sin crear nada. Un token de Turnstile sirve para una sola
    // petición: se vacía al mandarlo y se monta otro captcha.
    const token = captchaToken.current ?? "";
    captchaToken.current = null;
    inFlight.current = true;
    setCaptchaMissing(false);
    setResumedCents(null);
    startCheckout.mutate(
      { ...order, shownTotalCop: totalCop, captchaToken: token },
      {
        onSuccess: ({ order: started, reopened }) => {
          if (student) rememberSessionPurchase(started.reference);
          const cents = started.payment.amountInCents;
          if (reopened && cents !== totalCop * 100) setResumedCents(cents);
        },
        onError: (error) => {
          if (!token && error instanceof AppError && error.code === "CAPTCHA_REQUIRED") {
            // No había orden que reabrir: falta el captcha, no es un error de la compra.
            startCheckout.reset();
            setCaptchaMissing(true);
          }
        },
        onSettled: () => {
          inFlight.current = false;
          if (token) setCaptchaKey((key) => key + 1);
        },
      },
    );
  });

  function handleTokenChange(token: string | null) {
    captchaToken.current = token;
    if (token) setCaptchaMissing(false);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex w-full max-w-md flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="checkout-name">Nombre</Label>
        <Input
          id="checkout-name"
          autoComplete="name"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? "checkout-name-error" : undefined}
          {...form.register("name")}
        />
        <FieldError id="checkout-name-error">{errors.name?.message}</FieldError>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="checkout-email">Correo</Label>
        <Input
          id="checkout-email"
          type="email"
          autoComplete="email"
          placeholder="tu@correo.com"
          readOnly={student !== null}
          className="read-only:bg-muted"
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={
            errors.email ? "checkout-email-help checkout-email-error" : "checkout-email-help"
          }
          {...form.register("email")}
        />
        <p id="checkout-email-help" className="text-muted-foreground text-sm">
          {student
            ? `Es el correo de tu cuenta: la compra se suma a tus planes${
                hasCredit ? " y se descuenta lo que ya pagaste" : ""
              }.`
            : "Ahí te enviamos tu código de acceso."}
        </p>
        {student ? (
          <OtherEmailLink
            hasCredit={hasCredit}
            endSession={endSession}
            paying={startCheckout.isPending || form.formState.isSubmitting}
          />
        ) : null}
        <FieldError id="checkout-email-error">{errors.email?.message}</FieldError>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="checkout-whatsapp">WhatsApp (opcional)</Label>
        <Input
          id="checkout-whatsapp"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="300 123 4567"
          aria-invalid={errors.whatsapp ? true : undefined}
          aria-describedby={
            errors.whatsapp
              ? "checkout-whatsapp-help checkout-whatsapp-error"
              : "checkout-whatsapp-help"
          }
          {...form.register("whatsapp")}
        />
        <p id="checkout-whatsapp-help" className="text-muted-foreground text-sm">
          Solo para darte soporte si lo necesitas.
        </p>
        <FieldError id="checkout-whatsapp-error">{errors.whatsapp?.message}</FieldError>
      </div>

      <div className="flex flex-col gap-2">
        <Controller
          control={form.control}
          name="terms"
          render={({ field }) => (
            <div className="flex min-h-11 items-start gap-3 py-1">
              <Checkbox
                id="checkout-terms"
                ref={field.ref}
                name={field.name}
                checked={field.value}
                // Tras el primer intento, `reValidateMode: "onChange"` revalida al marcarla.
                onCheckedChange={(checked) => field.onChange(checked === true)}
                onBlur={field.onBlur}
                className="mt-0.5"
                aria-invalid={errors.terms ? true : undefined}
                aria-describedby={errors.terms ? "checkout-terms-error" : undefined}
              />
              <label htmlFor="checkout-terms" className="text-sm leading-6">
                Acepto los <LegalLink href="/terminos">términos</LegalLink>, el{" "}
                <LegalLink href="/aviso-salud">aviso de salud</LegalLink> y el{" "}
                <LegalLink href="/privacidad">tratamiento de mis datos</LegalLink>.
              </label>
            </div>
          )}
        />
        <FieldError id="checkout-terms-error">{errors.terms?.message}</FieldError>
      </div>

      <div className="flex flex-col gap-2">
        <Captcha key={captchaKey} provider={captcha} onTokenChange={handleTokenChange} />
        <FieldError id="checkout-captcha-error">
          {captchaMissing ? "Completa la verificación de seguridad para continuar." : null}
        </FieldError>
      </div>

      {startCheckout.isError && (
        <FieldError id="checkout-error">{errorMessage(startCheckout.error)}</FieldError>
      )}

      <div className="flex flex-col gap-3">
        <Button
          type="submit"
          variant="cta"
          size="lg"
          className="w-full"
          disabled={
            startCheckout.isPending || form.formState.isSubmitting || leaving || !priceReady
          }
        >
          {priceState === "updating" ? (
            <>
              <LoaderCircle className="animate-spin" aria-hidden />
              Actualizando el precio…
            </>
          ) : priceState === "failed" ? (
            "Precio no disponible"
          ) : startCheckout.isPending ? (
            <>
              <LoaderCircle className="animate-spin" aria-hidden />
              Abriendo el pago…
            </>
          ) : (
            `Pagar ${formatCop(totalCop)}`
          )}
        </Button>
        <p className="text-muted-foreground flex items-center justify-center gap-1.5 text-sm">
          <Lock className="size-4" aria-hidden />
          Pago seguro con Wompi
        </p>
        <p aria-live="polite" className="text-center text-sm">
          {startCheckout.isSuccess
            ? `${
                resumedCents === null
                  ? ""
                  : `Retomamos tu pago pendiente por ${formatCop(resumedCents / 100)}. `
              }Abrimos la ventana de pago de Wompi. Si la cerraste sin pagar, puedes intentarlo de nuevo.`
            : null}
        </p>
      </div>
    </form>
  );
}
