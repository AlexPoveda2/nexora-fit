"use client";

import { ChevronLeft, ClipboardList, ExternalLink, TicketCheck, UserX } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { QuestionnaireDetails } from "@/features/admin/direct-access";
import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { lastMoment } from "@/shared/lib/access-end";
import { formatDate } from "@/shared/lib/format-date";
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
  ENTITLEMENT_STATE_LABEL,
  ENTITLEMENT_STATE_TONE,
  entitlementName,
  entitlementState,
  keyStatusText,
  sortEntitlements,
  type KeyDetail,
  type KeyEntitlement,
} from "../domain/key";

import { Avatar, cardClass, Empty, Fact, rowClass, Section } from "./detail-card";
import { keyPath } from "./paths";
import { useKey } from "./use-keys";

/**
 * El lado derecho de /admin/acceso-directo: quién es el alumno elegido y sus accesos, para que Sam
 * sepa qué tiene antes de contestarle por WhatsApp. Solo se mira: lo que se cambia (ajustar,
 * revocar, cortesías) está en su ficha, a un clic.
 */
export function StudentAccessPanel({
  id,
  focusOnLoad = false,
  onBack,
}: {
  id: string;
  /** En celular la lista se oculta al elegir: el foco pasa al nombre del alumno cuando carga. */
  focusOnLoad?: boolean;
  /** En celular, volver a la lista. */
  onBack: () => void;
}) {
  const key = useKey(id);

  return (
    <div className="flex flex-col gap-4">
      <Button variant="ghost" className="-ml-2 self-start lg:hidden" onClick={onBack}>
        <ChevronLeft aria-hidden />
        Volver a la lista
      </Button>
      {key.isPending ? (
        <PanelSkeleton />
      ) : key.isError ? (
        isMissingKey(key.error) ? (
          <EmptyState
            icon={UserX}
            title="Ese alumno ya no existe"
            description="Elige otro de la lista."
          />
        ) : (
          <ErrorState message={errorMessage(key.error)} onRetry={() => void key.refetch()} />
        )
      ) : (
        <PanelContent keyDetail={key.data} focusOnLoad={focusOnLoad} />
      )}
    </div>
  );
}

const isMissingKey = (error: unknown) => error instanceof AppError && error.code === "NOT_FOUND";

function PanelContent({
  keyDetail: key,
  focusOnLoad,
}: {
  keyDetail: KeyDetail;
  focusOnLoad: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  // Solo al aparecer: volver a pedir el alumno no mueve el foco.
  const [focusNow] = useState(focusOnLoad);
  useEffect(() => {
    if (focusNow) heading.current?.focus();
  }, [focusNow]);
  // La hora en que se abrió decide qué acceso es «Programado»; no cambia en cada render.
  const [now] = useState(() => new Date());
  const entitlements = sortEntitlements(key.entitlements, now);

  return (
    <>
      <div className={cn(cardClass, "flex flex-col gap-4 p-4 md:p-5")}>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={key.name} className="size-12 text-xl" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2
              ref={heading}
              tabIndex={-1}
              className="text-xl font-semibold break-words outline-none"
            >
              {key.name}
            </h2>
            <p className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm">
              <span>
                ID <span className="text-foreground font-mono">{key.publicId}</span>
              </span>
              <Badge variant={key.active ? "success" : "neutral"}>{keyStatusText(key)}</Badge>
            </p>
          </div>
          <Link
            href={keyPath(key.id)}
            className={buttonVariants({ variant: "outline", className: "max-sm:w-full" })}
          >
            Ver ficha completa
            <ExternalLink aria-hidden />
          </Link>
        </div>
        <dl className="grid gap-4 sm:grid-cols-3">
          <Fact term="Correo">
            <span className="[overflow-wrap:anywhere]">{key.email}</span>
          </Fact>
          <Fact term="WhatsApp">{key.whatsapp ?? "—"}</Fact>
          <Fact term="Acceso hasta">
            {key.expiresAt ? formatDate(lastMoment(key.expiresAt)) : "Nunca ha tenido acceso"}
          </Fact>
        </dl>
      </div>

      <Section id="panel-accesos" title="Accesos" icon={TicketCheck} count={entitlements.length}>
        {entitlements.length === 0 ? (
          <Empty>No tiene accesos.</Empty>
        ) : (
          <ul className="divide-border divide-y">
            {entitlements.map((entitlement) => (
              <AccessRow key={entitlement.id} entitlement={entitlement} now={now} />
            ))}
          </ul>
        )}
      </Section>

      <Section id="panel-cuestionario" title="Cuestionario" icon={ClipboardList}>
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
    </>
  );
}

function AccessRow({ entitlement, now }: { entitlement: KeyEntitlement; now: Date }) {
  const state = entitlementState(entitlement, now);
  return (
    <li className={rowClass}>
      <span className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{entitlementName(entitlement)}</span>
        {entitlement.plan?.isCustom ? <Badge variant="outline">Personalizado</Badge> : null}
        <Badge variant={ENTITLEMENT_STATE_TONE[state]}>{ENTITLEMENT_STATE_LABEL[state]}</Badge>
      </span>
      <span className="text-muted-foreground text-sm">
        {/* Esperando a Sam, sus fechas son provisionales: el mes empieza al autorizar (PER-4). */}
        {entitlement.awaitingAuthorizationSince
          ? `Pagado el ${formatDate(entitlement.awaitingAuthorizationSince)}`
          : `${formatDate(entitlement.startsAt)} – ${formatDate(lastMoment(entitlement.endsAt))}`}
        {entitlement.order ? null : " · Cortesía"}
      </span>
    </li>
  );
}

function PanelSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy aria-label="Cargando el alumno">
      <Skeleton className="h-40 w-full rounded-lg" />
      <Skeleton className="h-48 w-full rounded-lg" />
    </div>
  );
}
