"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useId, useState, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { orderPath } from "@/features/admin/orders";
import { AppError } from "@/shared/domain/errors";
import {
  PURCHASE_LEVELS,
  purchaseLevelLabel,
  type PurchaseLevel,
} from "@/shared/domain/purchase-levels";
import { errorMessage } from "@/shared/lib/error-messages";
import { lastMoment } from "@/shared/lib/access-end";
import { formatDate } from "@/shared/lib/format-date";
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
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog";
import { FieldError } from "@/shared/ui/field-error";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";

import {
  deviceText,
  entitlementName,
  type KeyDetail,
  type KeyEntitlement,
  type KeySession,
} from "../domain/key";
import {
  COURTESY_DAYS_MAX,
  COURTESY_DAYS_MIN,
  courtesyPlans,
  devicesText,
  EMAIL_MAX,
  emailTakenBy,
  isSuperseded,
  lastDay,
  NAME_MAX,
  rejectedContactField,
  rejectedCourtesyField,
  untilRange,
  WHATSAPP_MAX,
  type ContactField,
  type CourtesyField,
  type CourtesyType,
  type RegenerateResult,
} from "../domain/key-actions";

import { keyPath } from "./paths";
import {
  useCloseSessions,
  useCourtesyPlans,
  useExtendEntitlement,
  useGrantCourtesy,
  useRegenerateCode,
  useResendCode,
  useRevokeEntitlement,
  useUpdateContact,
} from "./use-key-actions";

/** Qué diálogo está abierto; los de una fila llevan su sesión o su acceso. */
export type SupportDialog =
  | { kind: "contact" }
  | { kind: "resend" }
  | { kind: "regenerate" }
  | { kind: "courtesy" }
  | { kind: "close-sessions"; session: KeySession | null }
  | { kind: "extend"; entitlement: KeyEntitlement }
  | { kind: "revoke"; entitlement: KeyEntitlement };

type HostProps = {
  keyDetail: KeyDetail;
  /** El último diálogo pedido; `open` dice si se ve (se conserva al cerrar para la animación). */
  dialog: SupportDialog | null;
  open: boolean;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
  /** El código cambió pero el correo no salió: el detalle lo deja escrito. */
  onRegenerateWithoutEmail: (result: RegenerateResult) => void;
  /** El código llegó al correo (reenviado o regenerado): el aviso anterior ya no aplica. */
  onCodeDelivered: () => void;
};

/**
 * Los diálogos de soporte (TF-58). Siempre montados (el botón que abrió uno puede desaparecer al
 * terminar, p. ej. revocar un acceso): el contenido vive mientras se ve y su estado empieza de cero
 * en cada apertura. Mientras una acción espera, el diálogo no se cierra ni se puede repetir.
 */
export function SupportDialogs(props: HostProps) {
  const { dialog, open } = props;
  const [busy, setBusy] = useState(false);
  const close = () => {
    if (!busy) props.onClose();
  };
  const done = () => {
    setBusy(false);
    props.onClose();
  };
  const shared = { keyDetail: props.keyDetail, onBusy: setBusy, onDone: done };

  const confirm = (kind: SupportDialog["kind"], content: ReactNode) => (
    <AlertDialog open={open && dialog?.kind === kind} onOpenChange={(next) => !next && close()}>
      <AlertDialogContent onCloseAutoFocus={props.onCloseAutoFocus}>{content}</AlertDialogContent>
    </AlertDialog>
  );
  const form = (kind: SupportDialog["kind"], content: ReactNode) => (
    <Dialog open={open && dialog?.kind === kind} onOpenChange={(next) => !next && close()}>
      <DialogContent onCloseAutoFocus={props.onCloseAutoFocus} showCloseButton={!busy}>
        {content}
      </DialogContent>
    </Dialog>
  );

  return (
    <>
      {form("contact", <ContactForm {...shared} />)}
      {confirm("resend", <ResendConfirm {...shared} onDelivered={props.onCodeDelivered} />)}
      {confirm(
        "regenerate",
        <RegenerateConfirm
          {...shared}
          onWithoutEmail={props.onRegenerateWithoutEmail}
          onDelivered={props.onCodeDelivered}
        />,
      )}
      {form("courtesy", <CourtesyForm {...shared} />)}
      {confirm(
        "close-sessions",
        dialog?.kind === "close-sessions" ? (
          <CloseSessionsConfirm {...shared} session={dialog.session} />
        ) : null,
      )}
      {form(
        "extend",
        dialog?.kind === "extend" ? (
          <ExtendForm {...shared} entitlement={dialog.entitlement} />
        ) : null,
      )}
      {confirm(
        "revoke",
        dialog?.kind === "revoke" ? (
          <RevokeConfirm {...shared} entitlement={dialog.entitlement} />
        ) : null,
      )}
    </>
  );
}

type ContentProps = {
  keyDetail: KeyDetail;
  onBusy: (busy: boolean) => void;
  onDone: () => void;
};

function Pending({ children }: { children: string }) {
  return (
    <>
      <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
      {children}
    </>
  );
}

/** Editar nombre, correo y WhatsApp. Al cambiar el correo avisa antes de guardar. */
function ContactForm({ keyDetail: key, onBusy, onDone }: ContentProps) {
  const id = useId();
  const mutation = useUpdateContact(key);
  const [form, setForm] = useState({
    name: key.name,
    email: key.email,
    whatsapp: key.whatsapp ?? "",
  });
  const emailChanged = form.email.trim().toLowerCase() !== key.email.toLowerCase();
  const field = rejectedContactField(mutation.error);
  const takenBy = emailTakenBy(mutation.error);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (mutation.isPending) return;
    onBusy(true);
    mutation.mutate(form, {
      onSuccess: (summary) => {
        toast.success(summary ? "Datos del alumno guardados." : "No había cambios que guardar.");
        onDone();
      },
      onSettled: () => onBusy(false),
    });
  }

  const fieldError = (name: ContactField): string | null => {
    if (name === "email" && takenBy) return "Ya hay un alumno con ese correo.";
    if (field !== name) return null;
    return {
      name: `Escribe el nombre (hasta ${NAME_MAX} caracteres).`,
      email: "Escribe un correo válido, como nombre@correo.com.",
      whatsapp: "Escribe un celular de Colombia de 10 dígitos, como 300 123 4567.",
    }[name];
  };
  const generalError = mutation.isError && !field && !takenBy ? errorMessage(mutation.error) : null;

  const input = (name: ContactField, label: string, extra: ComponentProps<"input">) => {
    const error = fieldError(name);
    return (
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-${name}`}>{label}</Label>
        <Input
          id={`${id}-${name}`}
          value={form[name]}
          disabled={mutation.isPending}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-${name}-error` : undefined}
          onChange={(event) => setForm({ ...form, [name]: event.target.value })}
          {...extra}
        />
        <FieldError id={`${id}-${name}-error`}>
          {error}
          {name === "email" && takenBy ? (
            <>
              {" "}
              <Link
                href={keyPath(takenBy)}
                className="font-medium underline underline-offset-4"
                onClick={onDone}
              >
                Abrir ese alumno
              </Link>
            </>
          ) : null}
        </FieldError>
      </div>
    );
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <DialogHeader>
        <DialogTitle>Editar datos del alumno</DialogTitle>
        <DialogDescription>El código de acceso no cambia.</DialogDescription>
      </DialogHeader>
      {input("name", "Nombre", { maxLength: NAME_MAX })}
      {input("email", "Correo", { type: "email", inputMode: "email", maxLength: EMAIL_MAX })}
      {input("whatsapp", "WhatsApp (opcional)", {
        type: "tel",
        inputMode: "tel",
        maxLength: WHATSAPP_MAX,
      })}
      {emailChanged ? (
        <p role="status" className="border-warning rounded-lg border p-3 text-sm">
          El código y la recuperación llegarán al correo nuevo. Si el correo viejo ya no es del
          alumno, regenera el código después.
        </p>
      ) : null}
      <FieldError id={`${id}-error`}>{generalError}</FieldError>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline" disabled={mutation.isPending}>
            Cancelar
          </Button>
        </DialogClose>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? <Pending>Guardando…</Pending> : "Guardar cambios"}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Reenviar el mismo código. Cada clic manda un correo: el botón espera la respuesta. */
function ResendConfirm({
  keyDetail: key,
  onBusy,
  onDone,
  onDelivered,
}: ContentProps & { onDelivered: () => void }) {
  const id = useId();
  const mutation = useResendCode(key.id);

  function confirm() {
    if (mutation.isPending) return;
    onBusy(true);
    mutation.mutate(undefined, {
      onSuccess: ({ email }) => {
        toast.success(`Código reenviado a ${email}.`);
        onDelivered();
        onDone();
      },
      onSettled: () => onBusy(false),
    });
  }

  const error = mutation.isError ? errorMessage(mutation.error) : null;

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>¿Reenviar el código a {key.email}?</AlertDialogTitle>
        <AlertDialogDescription>
          Le llega el mismo código que ya tiene. No cambia nada más.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <FieldError id={`${id}-error`}>{error}</FieldError>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={mutation.isPending}>Cancelar</AlertDialogCancel>
        <Button disabled={mutation.isPending} onClick={confirm}>
          {mutation.isPending ? (
            <Pending>Enviando…</Pending>
          ) : mutation.isError ? (
            "Reenviar de nuevo"
          ) : (
            "Reenviar código"
          )}
        </Button>
      </AlertDialogFooter>
    </>
  );
}

/**
 * Regenerar: el código actual deja de servir y se cierran todas las sesiones. El código nuevo va
 * solo al correo; aquí nunca se muestra (la API no lo devuelve).
 */
function RegenerateConfirm({
  keyDetail: key,
  onBusy,
  onDone,
  onWithoutEmail,
  onDelivered,
}: ContentProps & {
  onWithoutEmail: (result: RegenerateResult) => void;
  onDelivered: () => void;
}) {
  const id = useId();
  const mutation = useRegenerateCode(key.id);
  const sessions = key.sessions.length;

  function confirm() {
    if (mutation.isPending) return;
    onBusy(true);
    mutation.mutate(undefined, {
      onSuccess: (result) => {
        if (result.emailSent) {
          toast.success(
            `Código nuevo enviado a ${result.email}.${closedText(result.revokedSessions, "")}`,
          );
          onDelivered();
        } else {
          onWithoutEmail(result);
        }
        onDone();
      },
      onSettled: () => onBusy(false),
    });
  }

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>¿Regenerar el código de {key.name}?</AlertDialogTitle>
        <AlertDialogDescription>
          El código actual deja de funcionar ya
          {sessions > 0
            ? ` y se cierran ${sessions === 1 ? "su dispositivo abierto" : `sus ${devicesText(sessions)} abiertos`}`
            : ""}
          . El código nuevo le llega a {key.email}; aquí no se muestra.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <FieldError id={`${id}-error`}>
        {mutation.isError ? errorMessage(mutation.error) : null}
      </FieldError>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={mutation.isPending}>Cancelar</AlertDialogCancel>
        <Button variant="destructive" disabled={mutation.isPending} onClick={confirm}>
          {mutation.isPending ? <Pending>Regenerando…</Pending> : "Regenerar código"}
        </Button>
      </AlertDialogFooter>
    </>
  );
}

/** Cerrar una sesión o todas: el alumno tendrá que entrar de nuevo. */
function CloseSessionsConfirm({
  keyDetail: key,
  session,
  onBusy,
  onDone,
}: ContentProps & { session: KeySession | null }) {
  const id = useId();
  const mutation = useCloseSessions(key.id);
  const count = key.sessions.length;

  function confirm() {
    if (mutation.isPending) return;
    onBusy(true);
    mutation.mutate(session?.id, {
      onSuccess: (closed) => {
        toast.success(
          closed > 0
            ? closedText(closed, "").trim()
            : session
              ? "Esa sesión ya estaba cerrada."
              : "No tenía dispositivos abiertos.",
        );
        onDone();
      },
      onSettled: () => onBusy(false),
    });
  }

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {session
            ? `¿Cerrar la sesión de ${deviceText(session.device)}?`
            : count === 1
              ? "¿Cerrar su dispositivo abierto?"
              : `¿Cerrar sus ${devicesText(count)} abiertos?`}
        </AlertDialogTitle>
        <AlertDialogDescription>
          Tendrá que entrar de nuevo con su código o con el enlace que le llega al correo.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <FieldError id={`${id}-error`}>
        {mutation.isError ? errorMessage(mutation.error) : null}
      </FieldError>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={mutation.isPending}>Cancelar</AlertDialogCancel>
        <Button variant="destructive" disabled={mutation.isPending} onClick={confirm}>
          {mutation.isPending ? (
            <Pending>Cerrando…</Pending>
          ) : session ? (
            "Cerrar sesión"
          ) : (
            "Cerrar sesiones"
          )}
        </Button>
      </AlertDialogFooter>
    </>
  );
}

/** « Se cerró 1 dispositivo.», « Se cerraron 3 dispositivos.»; con 0, `none`. */
function closedText(count: number, none: string): string {
  if (count === 0) return none;
  return count === 1 ? " Se cerró 1 dispositivo." : ` Se cerraron ${devicesText(count)}.`;
}

const DEFAULT_COURTESY_DAYS = "30";

const COURTESY_FIELD_ERROR: Record<CourtesyField, string> = {
  planId: "Elige el plan.",
  level: "Elige el nivel.",
  days: `Escribe de ${COURTESY_DAYS_MIN} a ${COURTESY_DAYS_MAX} días.`,
};

/**
 * Cortesía: un plan (estándar, en un nivel, o el personalizado del alumno) o el acceso directo, por
 * N días.
 */
function CourtesyForm({ keyDetail: key, onBusy, onDone }: ContentProps) {
  const id = useId();
  const mutation = useGrantCourtesy(key.id);
  const plans = useCourtesyPlans(true);
  const [type, setType] = useState<CourtesyType>("plan");
  const [planId, setPlanId] = useState("");
  const [level, setLevel] = useState<PurchaseLevel | "">("");
  const [days, setDays] = useState(DEFAULT_COURTESY_DAYS);
  const options = plans.data ? courtesyPlans(plans.data, key.id) : [];
  const plan = options.find((option) => option.id === planId) ?? null;
  // Antes de elegir el plan ya se pide: casi todos son estándar. El personalizado no tiene niveles.
  const showLevel = type === "plan" && !plan?.isCustom;
  const rejected = rejectedCourtesyField(mutation.error);
  // El error va en su campo si está a la vista. Un nivel que se mandó y la API rechazó no se
  // arregla eligiéndolo: va abajo, como error general.
  const visible: Record<CourtesyField, boolean> = {
    planId: type === "plan",
    level: showLevel && mutation.variables?.level == null,
    days: true,
  };
  const field = rejected && visible[rejected] ? rejected : null;
  // Cambiar lo que se da quita el error anterior: ya no es de este formulario.
  const clearError = () => {
    if (mutation.isError) mutation.reset();
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    if (mutation.isPending) return;
    onBusy(true);
    mutation.mutate(
      { type, plan, level: level || null, days: Number(days) },
      {
        onSuccess: () => {
          toast.success("Cortesía agregada. No se envió ningún correo.");
          onDone();
        },
        onSettled: () => onBusy(false),
      },
    );
  }

  const fieldError = (name: CourtesyField) => (field !== name ? null : COURTESY_FIELD_ERROR[name]);

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <DialogHeader>
        <DialogTitle>Dar una cortesía</DialogTitle>
        <DialogDescription>
          Si ya tiene ese acceso, la cortesía empieza cuando venza. No se envía ningún correo: a un
          alumno nuevo, después reenvíale el código.
        </DialogDescription>
      </DialogHeader>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Qué le das</legend>
        <RadioGroup
          value={type}
          onValueChange={(value) => {
            setType(value as CourtesyType);
            clearError();
          }}
          disabled={mutation.isPending}
          className="gap-3"
        >
          {(
            [
              ["plan", "Un plan"],
              ["direct_access", "Acceso directo (WhatsApp con Sam)"],
            ] as const
          ).map(([value, label]) => (
            <div key={value} className="flex min-h-11 items-center gap-3">
              <RadioGroupItem value={value} id={`${id}-tipo-${value}`} />
              <Label htmlFor={`${id}-tipo-${value}`}>{label}</Label>
            </div>
          ))}
        </RadioGroup>
      </fieldset>

      {type === "plan" ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-plan-elegido`}>Plan</Label>
          <Select
            value={planId}
            onValueChange={(value) => {
              setPlanId(value);
              clearError();
            }}
            disabled={mutation.isPending || !plans.data}
          >
            <SelectTrigger
              id={`${id}-plan-elegido`}
              className="w-full"
              aria-invalid={fieldError("planId") ? true : undefined}
              aria-describedby={fieldError("planId") ? `${id}-plan-error` : undefined}
            >
              <SelectValue placeholder={plans.isPending ? "Cargando planes…" : "Elige un plan"} />
            </SelectTrigger>
            <SelectContent>
              {options.map((plan) => (
                <SelectItem key={plan.id} value={plan.id}>
                  {plan.isCustom ? `${plan.name} (personalizado)` : plan.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {plans.isError ? (
            <p role="alert" className="flex flex-wrap items-center gap-x-2 text-sm">
              <span className="text-danger">No pudimos cargar los planes.</span>
              <Button
                type="button"
                variant="link"
                className="h-11 px-0"
                onClick={() => void plans.refetch()}
              >
                Reintentar
              </Button>
            </p>
          ) : null}
          <FieldError id={`${id}-plan-error`}>{fieldError("planId")}</FieldError>
        </div>
      ) : null}

      {showLevel ? (
        <fieldset
          className="flex flex-col gap-1"
          aria-describedby={`${id}-nivel-ayuda${fieldError("level") ? ` ${id}-nivel-error` : ""}`}
        >
          <legend className="mb-1 text-sm font-medium">Nivel</legend>
          <p id={`${id}-nivel-ayuda`} className="text-muted-foreground text-sm">
            Le da solo ese nivel del plan.
          </p>
          <RadioGroup
            value={level}
            onValueChange={(value) => {
              setLevel(value as PurchaseLevel);
              // El aviso «Elige el nivel.» se va al elegirlo.
              if (field === "level") mutation.reset();
            }}
            disabled={mutation.isPending}
            aria-invalid={fieldError("level") ? true : undefined}
            className="flex flex-wrap gap-x-6 gap-y-0"
          >
            {PURCHASE_LEVELS.map((value) => (
              <div key={value} className="flex min-h-11 items-center gap-3">
                <RadioGroupItem value={value} id={`${id}-nivel-${value}`} />
                <Label htmlFor={`${id}-nivel-${value}`}>{purchaseLevelLabel(value)}</Label>
              </div>
            ))}
          </RadioGroup>
          <FieldError id={`${id}-nivel-error`}>{fieldError("level")}</FieldError>
        </fieldset>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-dias`}>Días</Label>
        <Input
          id={`${id}-dias`}
          type="number"
          inputMode="numeric"
          min={COURTESY_DAYS_MIN}
          max={COURTESY_DAYS_MAX}
          step={1}
          value={days}
          disabled={mutation.isPending}
          aria-invalid={fieldError("days") ? true : undefined}
          aria-describedby={`${id}-dias-ayuda${fieldError("days") ? ` ${id}-dias-error` : ""}`}
          onChange={(event) => setDays(event.target.value)}
        />
        <span id={`${id}-dias-ayuda`} className="text-muted-foreground text-sm">
          De {COURTESY_DAYS_MIN} a {COURTESY_DAYS_MAX} días.
        </span>
        <FieldError id={`${id}-dias-error`}>{fieldError("days")}</FieldError>
      </div>

      <FieldError id={`${id}-error`}>
        {mutation.isError && !field ? errorMessage(mutation.error) : null}
      </FieldError>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline" disabled={mutation.isPending}>
            Cancelar
          </Button>
        </DialogClose>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? <Pending>Guardando…</Pending> : "Dar cortesía"}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** «31/12/2026» a partir de un día `YYYY-MM-DD` (mediodía de Colombia: no cambia de día). */
const dayText = (day: string) => formatDate(`${day}T12:00:00-05:00`);

/** Ajustar el último día de un acceso (Colombia): alargarlo o acortarlo, dentro de lo que deja la API. */
function ExtendForm({
  keyDetail: key,
  entitlement,
  onBusy,
  onDone,
}: ContentProps & { entitlement: KeyEntitlement }) {
  const id = useId();
  const mutation = useExtendEntitlement(key.id);
  const [now] = useState(() => new Date());
  const range = untilRange(entitlement, now);
  const current = lastDay(entitlement.endsAt);
  const [until, setUntil] = useState(current < range.min ? range.min : current);
  const name = entitlementName(entitlement);
  const expired = Date.parse(entitlement.endsAt) <= now.getTime();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (mutation.isPending) return;
    onBusy(true);
    mutation.mutate(
      { entitlement, until, now },
      {
        onSuccess: () => {
          toast.success(`${name}: sirve hasta el ${dayText(until)}.`);
          onDone();
        },
        onError: (error) => {
          if (error instanceof AppError && error.code === "ENTITLEMENT_REVOKED") {
            toast(errorMessage(error));
            onDone();
          }
        },
        onSettled: () => onBusy(false),
      },
    );
  }

  const error = isSuperseded(mutation.error)
    ? "Este acceso ya venció y tiene otro vigente: ajusta el último."
    : mutation.error instanceof AppError && mutation.error.code === "INVALID_ENTITLEMENT"
      ? `Elige un día entre el ${dayText(range.min)} y el ${dayText(range.max)}.`
      : mutation.isError
        ? errorMessage(mutation.error)
        : null;

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <DialogHeader>
        <DialogTitle>Ajustar {name}</DialogTitle>
        <DialogDescription>
          {expired ? "Venció el" : "Hoy sirve hasta el"}{" "}
          {formatDate(lastMoment(entitlement.endsAt))}. Lo que viene después en cola se corre solo.
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-hasta`}>Último día</Label>
        <Input
          id={`${id}-hasta`}
          type="date"
          min={range.min}
          max={range.max}
          value={until}
          disabled={mutation.isPending}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-hasta-ayuda${error ? ` ${id}-error` : ""}`}
          onChange={(event) => setUntil(event.target.value)}
        />
        <span id={`${id}-hasta-ayuda`} className="text-muted-foreground text-sm">
          Del {dayText(range.min)} al {dayText(range.max)}.
        </span>
      </div>
      <FieldError id={`${id}-error`}>{error}</FieldError>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline" disabled={mutation.isPending}>
            Cancelar
          </Button>
        </DialogClose>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? <Pending>Guardando…</Pending> : "Guardar"}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Revocar un acceso: irreversible y adelanta lo que estaba en cola. No anula la orden. */
function RevokeConfirm({
  keyDetail: key,
  entitlement,
  onBusy,
  onDone,
}: ContentProps & { entitlement: KeyEntitlement }) {
  const id = useId();
  const mutation = useRevokeEntitlement(key.id);
  const name = entitlementName(entitlement);

  function confirm() {
    if (mutation.isPending) return;
    onBusy(true);
    mutation.mutate(entitlement.id, {
      onSuccess: () => {
        toast.success(`${name}: acceso revocado.`);
        onDone();
      },
      onError: (error) => {
        if (error instanceof AppError && error.code === "ENTITLEMENT_REVOKED") {
          toast(errorMessage(error));
          onDone();
        }
      },
      onSettled: () => onBusy(false),
    });
  }

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>¿Revocar {name}?</AlertDialogTitle>
        <AlertDialogDescription>
          El alumno lo pierde ya y lo que estaba en cola detrás empieza antes. No se puede deshacer.
        </AlertDialogDescription>
      </AlertDialogHeader>
      {entitlement.order ? (
        <p className="border-warning rounded-lg border p-3 text-sm">
          Esto no anula la orden{" "}
          <Link
            href={orderPath(entitlement.order.id)}
            className="font-mono font-medium underline underline-offset-4"
          >
            {entitlement.order.reference}
          </Link>{" "}
          ni sus créditos. Si fue un reembolso, anula la orden.
        </p>
      ) : null}
      <FieldError id={`${id}-error`}>
        {mutation.isError ? errorMessage(mutation.error) : null}
      </FieldError>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={mutation.isPending}>Cancelar</AlertDialogCancel>
        <Button variant="destructive" disabled={mutation.isPending} onClick={confirm}>
          {mutation.isPending ? <Pending>Revocando…</Pending> : "Revocar acceso"}
        </Button>
      </AlertDialogFooter>
    </>
  );
}
