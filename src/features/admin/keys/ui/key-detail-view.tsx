"use client";

import {
  CircleAlert,
  ClipboardList,
  Coins,
  Gift,
  IdCard,
  KeyRound,
  LifeBuoy,
  LogOut,
  Pencil,
  Receipt,
  Send,
  Smartphone,
  TicketCheck,
  UserX,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRef, useState, type MouseEvent, type ReactNode } from "react";

import { QuestionnaireDetails } from "@/features/admin/direct-access";
import {
  isOrderStatus,
  OrderStatusBadge,
  orderPath,
  ordersPathWith,
} from "@/features/admin/orders";
import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { formatCop } from "@/shared/lib/format-cop";
import { lastMoment } from "@/shared/lib/access-end";
import { purchaseLevelLabel, type PurchaseLevel } from "@/shared/domain/purchase-levels";
import { formatDate, formatDateTime } from "@/shared/lib/format-date";
import { cn } from "@/shared/lib/utils";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/shared/ui/accordion";
import { Badge } from "@/shared/ui/badge";
import { Button, buttonVariants } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";

import {
  creditKindText,
  creditState,
  deviceText,
  ENTITLEMENT_STATE_LABEL,
  ENTITLEMENT_STATE_TONE,
  entitlementLevelText,
  entitlementName,
  entitlementState,
  keyStatusText,
  orderLevel,
  sortEntitlements,
  type KeyCredit,
  type KeyDetail,
  type KeyEntitlement,
  type KeyOrder,
  type KeySession,
  type OrderRef,
} from "../domain/key";

import { BackLink } from "./back-link";
import { KEYS_PATH } from "./paths";
import { SupportDialogs, type SupportDialog } from "./support-dialogs";
import { useKey } from "./use-keys";

// Un id mal escrito en la URL responde 422 (FastAPI valida el UUID): también «no existe».
const isMissingKey = (error: unknown) =>
  error instanceof AppError && (error.code === "NOT_FOUND" || error.code === "VALIDATION_ERROR");

/**
 * /admin/alumnos/[id] (TF-57, spec `KeyDetail`). Desde `lg`, dos columnas (pedido de Alex): a la
 * izquierda la información personal y las acciones de soporte; a la derecha accesos, dispositivos,
 * órdenes, créditos y el cuestionario, cada uno en su cuadro. En celular, una columna en ese orden.
 * El código de acceso no se muestra nunca (la API no lo devuelve).
 */
export function KeyDetailView({ id }: { id: string }) {
  const key = useKey(id);

  return (
    <div className="flex flex-col gap-4 px-4 py-6 lg:px-8 lg:py-10">
      <BackLink href={KEYS_PATH}>Alumnos</BackLink>
      {/* Lo ya cargado manda: un refetch fallido en segundo plano no tapa al alumno. */}
      {key.data ? (
        <DetailContent keyDetail={key.data} />
      ) : key.isPending || key.isFetching ? (
        <DetailSkeleton />
      ) : isMissingKey(key.error) ? (
        <EmptyState
          icon={UserX}
          title="Este alumno no existe"
          action={
            <Button asChild variant="outline">
              <Link href={KEYS_PATH}>Buscar alumnos</Link>
            </Button>
          }
        />
      ) : (
        <ErrorState message={errorMessage(key.error)} onRetry={() => void key.refetch()} />
      )}
    </div>
  );
}

/**
 * Qué diálogo de soporte está abierto y quién lo abrió. Al cerrarse, el foco vuelve a ese botón; si
 * ya no existe (revocar quita los botones del acceso), va al título de la página.
 */
function useSupportDialog() {
  const [state, setState] = useState<{ dialog: SupportDialog | null; open: boolean }>({
    dialog: null,
    open: false,
  });
  const opener = useRef<HTMLElement | null>(null);
  const fallback = useRef<HTMLHeadingElement>(null);
  return {
    ...state,
    fallback,
    show: (dialog: SupportDialog) => (event: MouseEvent<HTMLElement>) => {
      opener.current = event.currentTarget;
      setState({ dialog, open: true });
    },
    close: () => setState((current) => ({ ...current, open: false })),
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      if (opener.current?.isConnected) opener.current.focus();
      else fallback.current?.focus();
    },
  };
}

function DetailContent({ keyDetail: key }: { keyDetail: KeyDetail }) {
  // La hora de abrir la página decide qué acceso es «Programado»; no cambia en cada render.
  const [now] = useState(() => new Date());
  const entitlements = sortEntitlements(key.entitlements, now);
  const support = useSupportDialog();
  const [codeNotSent, setCodeNotSent] = useState(false);

  return (
    <div className="grid w-full max-w-6xl items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)] xl:grid-cols-[24rem_minmax(0,1fr)]">
      {/* Izquierda: quién es y qué se le puede hacer. */}
      <div className="flex flex-col gap-6">
        <div className={cardClass}>
          <header className="flex items-center gap-4 border-b p-4 md:p-5">
            <span
              aria-hidden
              className="bg-cta text-cta-foreground font-display flex size-14 shrink-0 items-center justify-center rounded-full text-2xl tracking-wide"
            >
              {initials(key.name)}
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <h1
                ref={support.fallback}
                tabIndex={-1}
                className="text-xl font-semibold break-words outline-none md:text-2xl"
              >
                {key.name}
              </h1>
              <p className="text-muted-foreground text-sm">
                ID <span className="text-foreground font-mono">{key.publicId}</span>
              </p>
              <Badge variant={key.active ? "success" : "neutral"}>{keyStatusText(key)}</Badge>
            </div>
          </header>
          <section aria-labelledby="datos-titulo" className="flex flex-col gap-4 p-4 md:p-5">
            <CardTitle id="datos-titulo" icon={IdCard}>
              Información personal
            </CardTitle>
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              <Fact term="Correo">
                <span className="[overflow-wrap:anywhere]">{key.email}</span>
              </Fact>
              <Fact term="WhatsApp">{key.whatsapp ?? "—"}</Fact>
              <Fact term="Acceso hasta">
                {key.expiresAt ? formatDate(lastMoment(key.expiresAt)) : "Nunca ha tenido acceso"}
              </Fact>
              <Fact term="Alta">{key.createdAt ? formatDate(key.createdAt) : "—"}</Fact>
            </dl>
          </section>
        </div>

        <section
          aria-labelledby="acciones-titulo"
          className={cn(cardClass, "flex flex-col gap-4 p-4 md:p-5")}
        >
          <CardTitle id="acciones-titulo" icon={LifeBuoy}>
            Acciones
          </CardTitle>
          {codeNotSent ? (
            <div role="alert" className="border-danger flex gap-3 rounded-lg border p-4">
              <CircleAlert className="text-danger size-5 shrink-0" aria-hidden />
              <p className="text-sm">
                El código ya cambió, pero el correo a {key.email} no salió. Usa «Reenviar código»
                para enviárselo.
              </p>
            </div>
          ) : null}
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
            <Button
              variant="outline"
              className="justify-start"
              onClick={support.show({ kind: "resend" })}
            >
              <Send aria-hidden />
              Reenviar código
            </Button>
            <Button
              variant="outline"
              className="justify-start"
              onClick={support.show({ kind: "contact" })}
            >
              <Pencil aria-hidden />
              Editar datos
            </Button>
            <Button
              variant="outline"
              className="justify-start"
              onClick={support.show({ kind: "courtesy" })}
            >
              <Gift aria-hidden />
              Dar cortesía
            </Button>
            {key.sessions.length > 0 ? (
              <Button
                variant="outline"
                className="justify-start"
                onClick={support.show({ kind: "close-sessions", session: null })}
              >
                <LogOut aria-hidden />
                Cerrar todos los dispositivos
              </Button>
            ) : null}
            <Button
              variant="destructive"
              className="justify-start"
              onClick={support.show({ kind: "regenerate" })}
            >
              <KeyRound aria-hidden />
              Regenerar código
            </Button>
          </div>
        </section>
      </div>

      {/* Derecha: accesos, dispositivos y órdenes, cada uno en su cuadro. */}
      <div className="flex min-w-0 flex-col gap-6">
        <Section id="accesos" title="Accesos" icon={TicketCheck} count={entitlements.length}>
          {entitlements.length === 0 ? (
            <Empty>No tiene accesos.</Empty>
          ) : (
            <ul className="divide-border divide-y">
              {entitlements.map((entitlement) => (
                <EntitlementRow
                  key={entitlement.id}
                  entitlement={entitlement}
                  now={now}
                  onExtend={support.show({ kind: "extend", entitlement })}
                  onRevoke={support.show({ kind: "revoke", entitlement })}
                />
              ))}
            </ul>
          )}
        </Section>

        <Section
          id="dispositivos"
          title="Dispositivos"
          icon={Smartphone}
          count={key.sessions.length}
        >
          {key.sessions.length === 0 ? (
            <Empty>No tiene sesiones abiertas.</Empty>
          ) : (
            <ul className="divide-border divide-y">
              {key.sessions.map((session) => (
                <SessionRow
                  key={session.id}
                  session={session}
                  onClose={support.show({ kind: "close-sessions", session })}
                />
              ))}
            </ul>
          )}
        </Section>

        <Section
          id="ordenes"
          title="Órdenes"
          icon={Receipt}
          count={key.ordersTruncated ? null : key.orders.length}
        >
          {key.orders.length === 0 ? (
            <Empty>No tiene órdenes.</Empty>
          ) : (
            <ul className="divide-border divide-y">
              {key.orders.map((order) => (
                <OrderRow
                  key={order.id}
                  order={order}
                  level={orderLevel(order.id, key.entitlements)}
                />
              ))}
            </ul>
          )}
          {key.ordersTruncated ? (
            <div className="border-t px-4 py-1">
              <Link
                href={ordersPathWith({ q: key.email })}
                className="inline-flex min-h-11 w-fit items-center text-sm font-medium underline underline-offset-4 hover:no-underline"
              >
                Ver todas sus órdenes en Ventas
              </Link>
            </div>
          ) : null}
        </Section>

        {key.credits.length > 0 ? (
          <Section id="creditos" title="Créditos" icon={Coins} count={key.credits.length}>
            <ul className="divide-border divide-y">
              {key.credits.map((credit) => (
                <CreditRow key={credit.id} credit={credit} />
              ))}
            </ul>
          </Section>
        ) : null}

        <Section id="cuestionario" title="Cuestionario" icon={ClipboardList}>
          {key.questionnaire ? (
            // Datos de salud: cerrado de entrada, se abre para leerlo antes de contestar.
            <Accordion type="single" collapsible>
              <AccordionItem value="respuestas">
                <AccordionTrigger className="px-4">Ver las respuestas</AccordionTrigger>
                <AccordionContent className="px-4 pb-4">
                  <QuestionnaireDetails questionnaire={key.questionnaire} />
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          ) : (
            <Empty>No lo ha enviado.</Empty>
          )}
        </Section>
      </div>

      <SupportDialogs
        keyDetail={key}
        dialog={support.dialog}
        open={support.open}
        onClose={support.close}
        onCloseAutoFocus={support.onCloseAutoFocus}
        onRegenerateWithoutEmail={() => setCodeNotSent(true)}
        onCodeDelivered={() => setCodeNotSent(false)}
      />
    </div>
  );
}

/** Cuadro del detalle (panel): fondo `card`, borde y el radio del panel. */
const cardClass = "bg-card overflow-hidden rounded-lg border";

/** Iniciales del avatar (decorativo): las dos primeras palabras del nombre. */
function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

/** Título de un cuadro con su ícono en una pastilla roja suave (acento del panel, decorativo). */
function CardTitle({
  id,
  icon: Icon,
  children,
}: {
  id: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <h2 id={id} className="flex items-center gap-3 text-base font-semibold">
      <span
        aria-hidden
        className="bg-cta/10 text-cta flex size-9 shrink-0 items-center justify-center rounded-md"
      >
        <Icon className="size-5" />
      </span>
      {children}
    </h2>
  );
}

function Section({
  id,
  title,
  icon,
  count,
  children,
}: {
  id: string;
  title: string;
  icon: LucideIcon;
  /** Se muestra en una píldora junto al título; `null` u omitido, sin número. */
  count?: number | null;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-titulo`} className={cardClass}>
      <div className="border-b px-4 py-3">
        <CardTitle id={`${id}-titulo`} icon={icon}>
          {title}
          {count ? (
            <span className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs font-medium tabular-nums">
              {" "}
              {count}
            </span>
          ) : null}
        </CardTitle>
      </div>
      {children}
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="text-muted-foreground px-4 py-4 text-sm">{children}</p>;
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-muted-foreground text-sm">{term}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

// Filas dentro de un cuadro: las separa `divide-y` de la lista.
const rowClass =
  "flex flex-col gap-1 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-3";

function OrderLink({ order }: { order: OrderRef }) {
  return (
    <Link
      href={orderPath(order.id)}
      className="inline-flex min-h-11 items-center font-mono underline underline-offset-4 hover:no-underline"
    >
      {order.reference}
    </Link>
  );
}

type RowAction = (event: MouseEvent<HTMLElement>) => void;

function EntitlementRow({
  entitlement,
  now,
  onExtend,
  onRevoke,
}: {
  entitlement: KeyEntitlement;
  now: Date;
  onExtend: RowAction;
  onRevoke: RowAction;
}) {
  const state = entitlementState(entitlement, now);
  const name = entitlementName(entitlement);
  const level = entitlementLevelText(entitlement);
  return (
    <li className={rowClass}>
      <span className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{entitlementName(entitlement)}</span>
        {entitlement.plan?.isCustom ? <Badge variant="outline">Personalizado</Badge> : null}
        {level ? <Badge variant="outline">{level}</Badge> : null}
        <Badge variant={ENTITLEMENT_STATE_TONE[state]}>{ENTITLEMENT_STATE_LABEL[state]}</Badge>
      </span>
      <span className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-sm">
        {/* Esperando a Sam, sus fechas son provisionales: el mes empieza al autorizar (PER-4). */}
        {entitlement.awaitingAuthorizationSince ? (
          <span>Pagado el {formatDate(entitlement.awaitingAuthorizationSince)}</span>
        ) : (
          <span>
            {formatDate(entitlement.startsAt)} – {formatDate(lastMoment(entitlement.endsAt))}
          </span>
        )}
        <span aria-hidden>·</span>
        {entitlement.order ? <OrderLink order={entitlement.order} /> : <span>Cortesía</span>}
      </span>
      {/* Un acceso revocado ya no admite cambios (la API responde 409). */}
      {entitlement.revoked ? null : (
        <span className="flex gap-2 sm:basis-full sm:justify-end">
          {/* Sin fechas todavía no se ajusta (la API responde 422): se autoriza desde su plan. */}
          {entitlement.awaitingAuthorizationSince && entitlement.plan ? (
            <Link
              href={`/admin/personalizados/${encodeURIComponent(entitlement.plan.id)}`}
              className={buttonVariants({ variant: "outline", size: "sm", className: "h-11" })}
            >
              Autorizar<span className="sr-only"> {name}</span>
            </Link>
          ) : (
            <Button variant="outline" size="sm" className="h-11" onClick={onExtend}>
              Ajustar<span className="sr-only"> {name}</span>
            </Button>
          )}
          <Button variant="ghost" size="sm" className="text-danger h-11" onClick={onRevoke}>
            Revocar<span className="sr-only"> {name}</span>
          </Button>
        </span>
      )}
    </li>
  );
}

function SessionRow({ session, onClose }: { session: KeySession; onClose: RowAction }) {
  return (
    <li className={rowClass}>
      <span className="font-medium">{deviceText(session.device)}</span>
      <span className="text-muted-foreground flex flex-col text-sm sm:items-end">
        <span>Último uso: {formatDateTime(session.lastUsedAt)}</span>
        <span>
          Entró el {formatDate(session.createdAt)} · IP {session.ip}
        </span>
      </span>
      <span className="flex sm:basis-full sm:justify-end">
        <Button variant="ghost" size="sm" className="text-danger h-11" onClick={onClose}>
          Cerrar sesión<span className="sr-only"> de {deviceText(session.device)}</span>
        </Button>
      </span>
    </li>
  );
}

function OrderRow({ order, level }: { order: KeyOrder; level: PurchaseLevel | null }) {
  return (
    <li className={rowClass}>
      <span className="flex flex-wrap items-center gap-2">
        <OrderLink order={order} />
        <OrderStatusBadge status={isOrderStatus(order.status) ? order.status : null} />
      </span>
      <span className="text-muted-foreground text-sm">
        {order.productName ?? "Producto eliminado"}
        {level ? ` · ${purchaseLevelLabel(level)}` : ""} · {formatCop(order.amountCop)} ·{" "}
        {formatDate(order.approvedAt ?? order.createdAt)}
      </span>
    </li>
  );
}

function CreditRow({ credit }: { credit: KeyCredit }) {
  const state = creditState(credit.state);
  return (
    <li className={rowClass}>
      <span className="flex flex-wrap items-center gap-2">
        <span className="font-medium">
          {creditKindText(credit.kind)} · {formatCop(credit.amountCop)}
        </span>
        <Badge variant={state.tone}>{state.label}</Badge>
      </span>
      <span className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-sm">
        {/* Como un acceso: sirve mientras `at < expires_at` (el de la mejora al pack es el
            `ends_at` del plan que lo generó). */}
        <span>Vence el {formatDate(lastMoment(credit.expiresAt))}</span>
        {credit.origin ? (
          <>
            <span aria-hidden>·</span>
            <span>
              De <OrderLink order={credit.origin} />
            </span>
          </>
        ) : null}
        {credit.usedBy ? (
          <>
            <span aria-hidden>·</span>
            <span>
              {credit.state === "reserved" ? "Reservado en" : "Usado en"}{" "}
              <OrderLink order={credit.usedBy} />
            </span>
          </>
        ) : null}
      </span>
    </li>
  );
}

function DetailSkeleton() {
  return (
    <div
      role="status"
      className="grid w-full max-w-6xl items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)] xl:grid-cols-[24rem_minmax(0,1fr)]"
      aria-busy
      aria-label="Cargando el alumno"
    >
      <Skeleton className="h-96 w-full" />
      <div className="flex flex-col gap-6">
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    </div>
  );
}
