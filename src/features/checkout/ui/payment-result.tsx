"use client";

import {
  CircleAlert,
  CircleCheck,
  LoaderCircle,
  SearchX,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, type ReactNode } from "react";

import { checkoutHref, monthsForDays } from "@/shared/domain/durations";
import { purchaseLevelLabel } from "@/shared/domain/purchase-levels";
import { errorMessage } from "@/shared/lib/error-messages";
import { OVERVIEW_QUERY_KEY, STUDENT_HOME_PATH } from "@/shared/lib/student-session";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Container } from "@/shared/ui/container";

import type { CurrentOrder } from "../domain/order";
import { AccessCodeCard } from "./access-code-card";
import { EnterPlanButton } from "./enter-plan-button";
import { useCheckoutOrder } from "./use-checkout-order";
import { isSessionPurchase } from "./session-purchase";

/** Lo que muestra cada estado (spec PaymentResult): ícono, título, explicación y acción. */
type ResultView = {
  icon: LucideIcon;
  iconClassName: string;
  title: string;
  description?: string;
  content?: ReactNode;
};

function EnterWithCodeLink() {
  return (
    <Button asChild size="lg" className="w-full">
      <Link href="/acceder">Entrar con mi código</Link>
    </Button>
  );
}

/** «Plan Boxeo (Intermedio)»: lo comprado, con el nivel si lo tiene (politicas.md `NIV-1`). */
function boughtName(order: CurrentOrder): string {
  const { name } = order.product;
  return order.level ? `${name} (${purchaseLevelLabel(order.level)})` : name;
}

/**
 * A dónde volver a intentar: el checkout del mismo producto con la misma duración y nivel, o los
 * planes si ya no existe.
 */
function RetryLink({ order }: { order: CurrentOrder }) {
  const href = order.product.slug
    ? checkoutHref(order.product.slug, monthsForDays(order.accessDays), order.level)
    : "/#deportes";
  return (
    <Button asChild variant="cta" size="lg" className="w-full">
      <Link href={href}>Intentar de nuevo</Link>
    </Button>
  );
}

const CHECKING: ResultView = {
  icon: LoaderCircle,
  iconClassName: "text-muted-foreground motion-safe:animate-spin",
  title: "Estamos confirmando tu pago…",
  description: "Esto suele tardar unos segundos. No cierres esta página.",
};

const APPROVED = { icon: CircleCheck, iconClassName: "text-success", title: "Pago aprobado" };
const FAILED = { icon: CircleAlert, iconClassName: "text-danger" };

function approvedView(order: CurrentOrder): ResultView {
  const result = order.result;
  // Renovó o mejoró con el correo de la sesión abierta en esta pestaña: vuelve a sus planes.
  if (result && !result.newKey && isSessionPurchase(order.reference)) {
    return {
      ...APPROVED,
      description: "Agregamos el plan a tu cuenta.",
      content: (
        <Button asChild size="lg" className="w-full">
          <Link href={STUDENT_HOME_PATH}>Ir a mis planes</Link>
        </Button>
      ),
    };
  }
  // La orden agregó el plan a una llave que ya existía: no se muestra código ni se abre sesión
  // (ajuste A2 del contrato), porque cualquiera pudo comprar con ese correo.
  if (result && !result.newKey) {
    return {
      ...APPROVED,
      description: "Agregamos el plan a tu acceso. Usa tu código de siempre o revisa tu correo.",
      content: <EnterWithCodeLink />,
    };
  }
  const bought = order.product.name ? `Ya tienes acceso a ${boughtName(order)}.` : undefined;
  // «Entrar a mi plan» abre la sesión sin escribir el código, solo si la API lo permite.
  const enter = result?.canStartSession ? <EnterPlanButton /> : <EnterWithCodeLink />;
  if (!result?.code) {
    // Aprobada sin datos de acceso o sin el código (la API no pudo leerlo): el correo de la
    // compra sí lo trae.
    return {
      ...APPROVED,
      description: [bought, "Te enviamos tu código de acceso al correo de la compra."]
        .filter(Boolean)
        .join(" "),
      content: enter,
    };
  }
  return {
    ...APPROVED,
    description: bought,
    content: <AccessCodeCard code={result.code} action={enter} />,
  };
}

function orderView(order: CurrentOrder): ResultView {
  switch (order.status) {
    case "approved":
      return approvedView(order);
    case "pending":
      return {
        icon: TriangleAlert,
        iconClassName: "text-warning",
        title: "Tu pago se está confirmando",
        description: "Te enviaremos el código a tu correo apenas se apruebe.",
      };
    case "declined":
      return {
        ...FAILED,
        title: "Tu pago fue rechazado",
        description: "No se hizo ningún cobro. Puedes intentarlo de nuevo con otro medio de pago.",
        content: <RetryLink order={order} />,
      };
    case "expired":
      return {
        ...FAILED,
        title: "Se acabó el tiempo para pagar",
        description: "No se hizo ningún cobro. Puedes intentarlo de nuevo.",
        content: <RetryLink order={order} />,
      };
    case "voided":
    case "refunded":
      return {
        ...FAILED,
        title: order.status === "voided" ? "Esta compra se anuló" : "Esta compra se reembolsó",
        description: "Ya no da acceso a ningún plan.",
        content: (
          <Button asChild variant="outline" size="lg" className="w-full">
            <Link href="/#deportes">Ver planes</Link>
          </Button>
        ),
      };
  }
}

/**
 * /pago/resultado (planeación §5.3, paso 6): consulta la orden de este navegador hasta que Wompi
 * la confirme y muestra su estado. Solo lee la cookie `nxf_checkout`; el `?id=` que agrega Wompi
 * a la URL no se usa.
 */
export function PaymentResult() {
  const { order, error, isPending, isFetching, refetch, timedOut } = useCheckoutOrder();
  const queryClient = useQueryClient();
  const approved = order?.status === "approved";
  // Lo comprado cambia «Mis planes» (planes, pack, renovaciones): no se muestra lo de antes.
  useEffect(() => {
    if (approved) void queryClient.invalidateQueries({ queryKey: OVERVIEW_QUERY_KEY });
  }, [approved, queryClient]);

  let view: ResultView;
  if (isPending || (order === undefined && isFetching)) {
    // También al tocar «Reintentar» tras un error: así se ve que se está intentando.
    view = CHECKING;
  } else if (order === undefined) {
    view = {
      ...FAILED,
      title: "No pudimos consultar tu pago",
      description: errorMessage(error),
      content: (
        <Button variant="outline" size="lg" className="w-full" onClick={() => refetch()}>
          Reintentar
        </Button>
      ),
    };
  } else if (order === null) {
    view = {
      icon: SearchX,
      iconClassName: "text-muted-foreground",
      title: "No encontramos tu pago",
      description:
        "No hay una compra reciente en este navegador. Si ya pagaste, te enviamos el código de acceso a tu correo.",
      content: <EnterWithCodeLink />,
    };
  } else if (order.status === "pending" && !timedOut) {
    view = CHECKING;
  } else {
    view = orderView(order);
  }

  const Icon = view.icon;
  return (
    <Container className="py-12 md:py-16">
      {/* La página cambia sola: esta región, que siempre está, anuncia el título de cada estado
          a quien usa lector de pantalla (una sola región, para no repetir los anuncios). */}
      <p aria-live="polite" className="sr-only">
        {view.title}
      </p>
      {/* Un estado por pantalla, centrado, con ícono de 48 px (spec PaymentResult). */}
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4 text-center">
        <Icon className={cn("size-12", view.iconClassName)} aria-hidden />
        <h1 className="font-display text-display-2 tracking-[0.01em]">{view.title}</h1>
        {view.description ? <p className="text-muted-foreground">{view.description}</p> : null}
        {view.content ? (
          <div className="mt-2 flex w-full flex-col items-center gap-4">{view.content}</div>
        ) : null}
      </div>
    </Container>
  );
}
