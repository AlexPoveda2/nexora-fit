"use client";

import {
  CircleAlert,
  CircleCheck,
  LoaderCircle,
  SearchX,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { errorMessage } from "@/shared/lib/error-messages";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Container } from "@/shared/ui/container";
import { ErrorState } from "@/shared/ui/error-state";

import type { CurrentOrder } from "../domain/order";
import { AccessCodeCard } from "./access-code-card";
import { useCheckoutOrder } from "./use-checkout-order";

type ResultStateProps = {
  icon: LucideIcon;
  iconClassName: string;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
};

/** Un estado por pantalla, centrado, con ícono de 48 px (spec PaymentResult). */
function ResultState({
  icon: Icon,
  iconClassName,
  title,
  description,
  children,
}: ResultStateProps) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4 text-center">
      <Icon className={cn("size-12", iconClassName)} aria-hidden />
      <h1 className="font-display text-display-2 tracking-[0.01em]">{title}</h1>
      {description ? <p className="text-muted-foreground">{description}</p> : null}
      {children ? (
        <div className="mt-2 flex w-full flex-col items-center gap-4">{children}</div>
      ) : null}
    </div>
  );
}

function EnterWithCodeLink() {
  return (
    <Button asChild size="lg" className="w-full">
      <Link href="/acceder">Entrar con mi código</Link>
    </Button>
  );
}

/** A dónde volver a intentar: el checkout del mismo producto, o los planes si ya no existe. */
function retryHref(order: CurrentOrder): string {
  return order.product.slug ? `/checkout/${order.product.slug}` : "/#deportes";
}

function RetryLink({ order }: { order: CurrentOrder }) {
  return (
    <Button asChild variant="cta" size="lg" className="w-full">
      <Link href={retryHref(order)}>Intentar de nuevo</Link>
    </Button>
  );
}

function Approved({ order }: { order: CurrentOrder }) {
  const result = order.result;
  const bought = order.product.name ? `Ya tienes acceso a ${order.product.name}.` : undefined;

  // La orden agregó el plan a una llave que ya existía: no se muestra código ni se abre sesión
  // (ajuste A2 del contrato), porque cualquiera pudo comprar con ese correo.
  if (!result?.newKey) {
    return (
      <ResultState
        icon={CircleCheck}
        iconClassName="text-success"
        title="Pago aprobado"
        description="Agregamos el plan a tu acceso. Usa tu código de siempre o revisa tu correo."
      >
        <EnterWithCodeLink />
      </ResultState>
    );
  }

  return (
    <ResultState
      icon={CircleCheck}
      iconClassName="text-success"
      title="Pago aprobado"
      description={bought}
    >
      {result.code ? (
        <AccessCodeCard code={result.code} />
      ) : (
        // La API no pudo leer el código en este momento; el correo de la compra sí lo trae.
        <p>Te enviamos tu código de acceso al correo de la compra.</p>
      )}
    </ResultState>
  );
}

/**
 * /pago/resultado (planeación §5.3, paso 6): consulta la orden de este navegador hasta que Wompi
 * la confirme y muestra su estado. Solo lee la cookie `nxf_checkout`; el `?id=` que agrega Wompi
 * a la URL no se usa.
 */
export function PaymentResult() {
  const { order, error, isPending, refetch, timedOut } = useCheckoutOrder();

  let content: ReactNode;
  if (isPending || (order?.status === "pending" && !timedOut)) {
    content = (
      <ResultState
        icon={LoaderCircle}
        iconClassName="text-muted-foreground motion-safe:animate-spin"
        title="Estamos confirmando tu pago…"
        description="Esto suele tardar unos segundos. No cierres esta página."
      />
    );
  } else if (order === undefined) {
    content = <ErrorState message={errorMessage(error)} onRetry={() => refetch()} />;
  } else if (order === null) {
    content = (
      <ResultState
        icon={SearchX}
        iconClassName="text-muted-foreground"
        title="No encontramos tu pago"
        description="No hay una compra reciente en este navegador. Si ya pagaste, te enviamos el código de acceso a tu correo."
      >
        <EnterWithCodeLink />
      </ResultState>
    );
  } else {
    content = <OrderState order={order} />;
  }

  // La región viva anuncia cada cambio de estado (de «confirmando» al resultado) a quien usa
  // lector de pantalla: la página cambia sola, sin que la persona haga nada.
  return (
    <Container className="py-12 md:py-16">
      <div aria-live="polite">{content}</div>
    </Container>
  );
}

function OrderState({ order }: { order: CurrentOrder }) {
  switch (order.status) {
    case "approved":
      return <Approved order={order} />;
    case "pending":
      return (
        <ResultState
          icon={TriangleAlert}
          iconClassName="text-warning"
          title="Tu pago se está confirmando"
          description="Te enviaremos el código a tu correo apenas se apruebe."
        />
      );
    case "declined":
      return (
        <ResultState
          icon={CircleAlert}
          iconClassName="text-danger"
          title="Tu pago fue rechazado"
          description="No se hizo ningún cobro. Puedes intentarlo de nuevo con otro medio de pago."
        >
          <RetryLink order={order} />
        </ResultState>
      );
    case "expired":
      return (
        <ResultState
          icon={CircleAlert}
          iconClassName="text-danger"
          title="Se acabó el tiempo para pagar"
          description="No se hizo ningún cobro. Puedes intentarlo de nuevo."
        >
          <RetryLink order={order} />
        </ResultState>
      );
    case "voided":
    case "refunded":
      return (
        <ResultState
          icon={CircleAlert}
          iconClassName="text-danger"
          title={order.status === "voided" ? "Esta compra se anuló" : "Esta compra se reembolsó"}
          description="Ya no da acceso a ningún plan."
        >
          <Button asChild variant="outline" size="lg" className="w-full">
            <Link href="/#deportes">Ver planes</Link>
          </Button>
        </ResultState>
      );
  }
}
