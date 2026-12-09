"use client";

import { CircleAlert, CircleCheck, LoaderCircle, RefreshCw, Undo2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { formatCop } from "@/shared/lib/format-cop";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/alert-dialog";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Label } from "@/shared/ui/label";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/radio-group";
import { Textarea } from "@/shared/ui/textarea";

import { wompiStatusText, type OrderDetail } from "../domain/order";
import {
  canReconcile,
  canVoid,
  creditsAlreadyUsed,
  isUnresolvedPaymentLink,
  reconcileMessage,
  VOID_KIND_LABEL,
  VOID_REASON_MAX,
  voidSummary,
  type ReconcileResult,
  type VoidKind,
  type VoidResult,
} from "../domain/order-actions";

import { orderPath } from "./paths";
import { isOrderConflict, useReconcileOrder, useVoidOrder } from "./use-orders";

type Outcome =
  | { kind: "void"; result: VoidResult }
  | { kind: "reconcile"; result: ReconcileResult }
  | { kind: "conflict"; message: string };

type DialogProps = {
  order: OrderDetail;
  open: boolean;
  onClose: () => void;
  /** Terminó (bien o con un 409): el diálogo se cierra y el resultado queda en el panel. */
  onSettled: (outcome: Outcome) => void;
  onCloseAutoFocus: (event: Event) => void;
};

/**
 * Acciones de la orden (TF-60, spec `OrderDetail`: «acciones abajo, las irreversibles con
 * AlertDialog»). Anular o reembolsar una aprobada; consultar a Wompi una del Widget sin resolver.
 * Lo que pasó queda escrito arriba de los botones hasta salir de la página.
 *
 * Los diálogos siguen montados aunque la orden cambie de estado (su botón desaparece): así el
 * resultado o el conflicto no se pierden a mitad del diálogo y el foco pasa al panel del resultado.
 */
export function OrderActions({ order }: { order: OrderDetail }) {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [dialog, setDialog] = useState<"void" | "reconcile" | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const settled = useRef(false);
  const voidable = canVoid(order);
  const reconcilable = canReconcile(order);

  function handleSettled(next: Outcome) {
    settled.current = true;
    setOutcome(next);
    setDialog(null);
  }

  function openDialog(which: "void" | "reconcile", opener: HTMLButtonElement) {
    openerRef.current = opener;
    setDialog(which);
  }

  /** Sin `AlertDialogTrigger` el foco al cerrar lo pone esto: el resultado, o el botón. */
  function handleCloseAutoFocus(event: Event) {
    event.preventDefault();
    const opener = openerRef.current;
    if (settled.current) {
      settled.current = false;
      panelRef.current?.focus();
    } else if (opener?.isConnected) {
      opener.focus();
    } else {
      headingRef.current?.focus();
    }
  }

  const dialogProps = {
    order,
    onClose: () => setDialog(null),
    onSettled: handleSettled,
    onCloseAutoFocus: handleCloseAutoFocus,
  };

  return (
    <section aria-labelledby="acciones-titulo" className="flex flex-col gap-3">
      <h2
        ref={headingRef}
        id="acciones-titulo"
        tabIndex={-1}
        className="text-xl font-medium outline-none"
      >
        Acciones
      </h2>
      {outcome ? (
        <div ref={panelRef} tabIndex={-1} className="outline-none">
          <OutcomePanel outcome={outcome} />
        </div>
      ) : null}
      {voidable || reconcilable ? (
        <div className="flex flex-col gap-3 sm:flex-row">
          {reconcilable ? (
            <Button
              variant="outline"
              className="w-full sm:w-fit"
              onClick={(event) => openDialog("reconcile", event.currentTarget)}
            >
              <RefreshCw aria-hidden />
              Consultar Wompi
            </Button>
          ) : null}
          {voidable ? (
            <Button
              variant="destructive"
              className="w-full sm:w-fit"
              onClick={(event) => openDialog("void", event.currentTarget)}
            >
              <Undo2 aria-hidden />
              Anular o reembolsar
            </Button>
          ) : null}
        </div>
      ) : (
        <p className="text-muted-foreground text-sm">
          {isUnresolvedPaymentLink(order)
            ? "Esta orden es de un link de pago: su pago se revisa en el panel de Wompi."
            : "Esta orden no tiene acciones pendientes."}
        </p>
      )}
      <ReconcileDialog {...dialogProps} open={dialog === "reconcile"} />
      <VoidDialog {...dialogProps} open={dialog === "void"} />
    </section>
  );
}

function OutcomePanel({ outcome }: { outcome: Outcome }) {
  if (outcome.kind === "conflict") {
    return (
      <div role="alert" className="border-warning flex gap-3 rounded-lg border p-4">
        <CircleAlert className="text-warning size-5 shrink-0" aria-hidden />
        <p className="text-sm">{outcome.message}</p>
      </div>
    );
  }
  if (outcome.kind === "reconcile") {
    const { result } = outcome;
    const message = reconcileMessage(result, wompiStatusText);
    return result.needsReview ? (
      <div role="alert" className="border-danger flex gap-3 rounded-lg border p-4">
        <CircleAlert className="text-danger size-5 shrink-0" aria-hidden />
        <p className="text-sm">{message}</p>
      </div>
    ) : (
      <div role="status" className="border-border flex gap-3 rounded-lg border p-4">
        <CircleCheck className="text-success size-5 shrink-0" aria-hidden />
        <p className="text-sm">{message}</p>
      </div>
    );
  }

  const { result } = outcome;
  const used = creditsAlreadyUsed(result);
  return (
    <div role="status" className="border-border flex flex-col gap-3 rounded-lg border p-4">
      <div className="flex gap-3">
        <CircleCheck className="text-success size-5 shrink-0" aria-hidden />
        <ul className="flex flex-col gap-1 text-sm">
          <li className="font-medium">
            {result.order.status === "refunded"
              ? "La orden quedó reembolsada."
              : "La orden quedó anulada."}{" "}
            Esto no mueve dinero: si hay que devolverlo, se hace en el panel de Wompi.
          </li>
          {voidSummary(result, formatCop).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
      {used.length > 0 ? (
        <ul className="flex flex-col gap-2 text-sm">
          {used.map((credit) => (
            <li key={credit.id} className="flex gap-3">
              <CircleAlert className="text-warning size-5 shrink-0" aria-hidden />
              <span>
                {credit.state === "reserved"
                  ? `El crédito de ${formatCop(credit.amountCop)} ya estaba descontado en la orden pendiente `
                  : `El crédito de ${formatCop(credit.amountCop)} ya se descontó en la orden pagada `}
                <Link
                  href={orderPath(credit.usedBy!.id)}
                  className="font-mono font-medium underline underline-offset-4 hover:no-underline"
                >
                  {credit.usedBy!.reference}
                </Link>
                {credit.state === "reserved"
                  ? ". Ese link conserva el precio con descuento: si no quieres sostenerlo, genera otro link."
                  : ". Decide en Wompi cuánto reembolsar de esa orden."}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** El texto de un 409: la orden ya no admite la acción (cambió en otra parte o es de un link). */
function conflictMessage(error: AppError): string {
  const reason =
    error.details !== null && typeof error.details === "object" && "reason" in error.details
      ? error.details.reason
      : null;
  if (reason === "payment_link") {
    return "Esta orden es de un link de pago: su pago se revisa en el panel de Wompi.";
  }
  return "La orden ya cambió de estado mientras tanto: arriba se muestra como está ahora.";
}

/** Un motivo que la API (o el caso de uso) no aceptó: se marca el campo. */
const isReasonError = (error: unknown) =>
  error instanceof AppError &&
  (error.code === "INVALID_VOID_REASON" || error.code === "VALIDATION_ERROR");

const REASON_REQUIRED = "Escribe el motivo: queda guardado en la orden.";
const REASON_INVALID = `Revisa el motivo: de 1 a ${VOID_REASON_MAX} caracteres.`;

const VOID_OPTIONS: { value: VoidKind; label: string; help: string }[] = [
  {
    value: "refunded",
    label: VOID_KIND_LABEL.refunded,
    help: "Le devolviste el dinero (o lo vas a devolver) en el panel de Wompi.",
  },
  {
    value: "voided",
    label: VOID_KIND_LABEL.voided,
    help: "Fraude, error o compra de prueba: no hay dinero que devolver.",
  },
];

/**
 * VoidDialog (TF-60): anular o reembolsar con motivo (obligatorio, hasta 500). Es irreversible:
 * `AlertDialog` con el título «¿Anular la orden NXF-…?» y el botón que repite el verbo (UX.md
 * «Confirmaciones»). Mientras se envía no se cierra ni admite otro envío.
 */
function VoidDialog({ order, open, onClose, onSettled, onCloseAutoFocus }: DialogProps) {
  const id = useId();
  const mutation = useVoidOrder(order.id);
  const [kind, setKind] = useState<VoidKind>("refunded");
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const focusReasonLater = useRef(false);
  const verb = VOID_KIND_LABEL[kind];

  // El campo está deshabilitado mientras se envía: el foco vuelve a él cuando se habilita.
  useEffect(() => {
    if (focusReasonLater.current && !mutation.isPending) {
      focusReasonLater.current = false;
      focusReason();
    }
  });

  function handleOpenChange(next: boolean) {
    if (next || mutation.isPending) return;
    mutation.reset();
    setReasonError(null);
    onClose();
  }

  function focusReason() {
    document.getElementById(`${id}-motivo`)?.focus();
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (mutation.isPending) return;
    if (reason.trim() === "") {
      setReasonError(REASON_REQUIRED);
      focusReason();
      return;
    }
    setReasonError(null);
    mutation.mutate(
      { status: kind, reason },
      {
        onSuccess: (result) => {
          setReason("");
          mutation.reset();
          onSettled({ kind: "void", result });
        },
        onError: (error) => {
          if (isOrderConflict(error)) {
            setReason("");
            mutation.reset();
            onSettled({ kind: "conflict", message: conflictMessage(error) });
          } else if (isReasonError(error)) {
            mutation.reset();
            setReasonError(REASON_INVALID);
            focusReasonLater.current = true;
          }
        },
      },
    );
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent onCloseAutoFocus={onCloseAutoFocus}>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <AlertDialogHeader>
            <AlertDialogTitle>
              ¿{verb} la orden{" "}
              <span className="font-mono whitespace-nowrap">{order.reference}</span>?
            </AlertDialogTitle>
            <AlertDialogDescription>
              El alumno pierde ya los accesos de esta orden y los créditos que generó se cancelan.
              No se puede deshacer. Esto no mueve dinero: si hay que devolverlo, se hace en el panel
              de Wompi.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">Qué pasó</legend>
            <RadioGroup
              value={kind}
              onValueChange={(value) => setKind(value as VoidKind)}
              disabled={mutation.isPending}
              className="gap-3"
            >
              {VOID_OPTIONS.map((option) => (
                <div key={option.value} className="flex items-start gap-3">
                  <RadioGroupItem
                    value={option.value}
                    id={`${id}-${option.value}`}
                    className="mt-0.5"
                    aria-describedby={`${id}-${option.value}-ayuda`}
                  />
                  <div className="flex flex-col">
                    <Label htmlFor={`${id}-${option.value}`}>{option.label}</Label>
                    <span
                      id={`${id}-${option.value}-ayuda`}
                      className="text-muted-foreground text-sm"
                    >
                      {option.help}
                    </span>
                  </div>
                </div>
              ))}
            </RadioGroup>
          </fieldset>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-motivo`}>Motivo</Label>
            <Textarea
              id={`${id}-motivo`}
              value={reason}
              maxLength={VOID_REASON_MAX}
              rows={3}
              placeholder="Pidió reembolso a los 2 días"
              disabled={mutation.isPending}
              aria-invalid={reasonError ? true : undefined}
              aria-describedby={`${id}-motivo-ayuda${reasonError ? ` ${id}-motivo-error` : ""}`}
              onChange={(event) => setReason(event.target.value)}
            />
            <span id={`${id}-motivo-ayuda`} className="text-muted-foreground text-sm">
              {reason.length} de {VOID_REASON_MAX} caracteres. Queda guardado en la orden.
            </span>
            <FieldError id={`${id}-motivo-error`}>{reasonError}</FieldError>
          </div>

          <FieldError id={`${id}-error`}>
            {mutation.isError ? errorMessage(mutation.error) : null}
          </FieldError>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={mutation.isPending}>Cancelar</AlertDialogCancel>
            {/* Button, no AlertDialogAction: el diálogo sigue abierto mientras se envía. */}
            <Button type="submit" variant="destructive" disabled={mutation.isPending}>
              {mutation.isPending ? (
                <>
                  <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
                  {kind === "refunded" ? "Reembolsando…" : "Anulando…"}
                </>
              ) : (
                `${verb} orden`
              )}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * «Consultar Wompi» con confirmación: si Wompi tiene el pago aprobado, la orden se aprueba y el
 * alumno recibe su acceso. 503 `PAYMENT_PROVIDER_UNAVAILABLE` se puede reintentar.
 */
function ReconcileDialog({ order, open, onClose, onSettled, onCloseAutoFocus }: DialogProps) {
  const id = useId();
  const mutation = useReconcileOrder(order.id);

  function handleOpenChange(next: boolean) {
    if (next || mutation.isPending) return;
    mutation.reset();
    onClose();
  }

  function confirm() {
    if (mutation.isPending) return;
    mutation.mutate(undefined, {
      onSuccess: (result) => {
        mutation.reset();
        onSettled({ kind: "reconcile", result });
      },
      onError: (error) => {
        if (!isOrderConflict(error)) return;
        mutation.reset();
        onSettled({ kind: "conflict", message: conflictMessage(error) });
      },
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent onCloseAutoFocus={onCloseAutoFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>
            ¿Consultar a Wompi la orden{" "}
            <span className="font-mono whitespace-nowrap">{order.reference}</span>?
          </AlertDialogTitle>
          <AlertDialogDescription>
            Se pregunta a Wompi por el pago en este momento. Si está aprobado, la orden se aprueba y
            el alumno recibe su acceso y su código por correo.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <FieldError id={`${id}-error`}>
          {mutation.isError ? errorMessage(mutation.error) : null}
        </FieldError>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>Cancelar</AlertDialogCancel>
          <Button type="button" disabled={mutation.isPending} onClick={confirm}>
            {mutation.isPending ? (
              <>
                <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
                Consultando…
              </>
            ) : mutation.isError ? (
              "Consultar de nuevo"
            ) : (
              "Consultar Wompi"
            )}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
