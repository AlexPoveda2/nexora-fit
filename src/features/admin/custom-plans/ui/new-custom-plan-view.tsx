"use client";

import { CircleCheck, PenLine, Plus } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";

import { formatDateTime } from "@/shared/lib/format-date";
import { Button, buttonVariants } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

import { editorPath, type CustomPlan } from "../domain/custom-plan";

import { CopyLinkButton } from "./copy-link-button";
import { CustomPlanForm } from "./custom-plan-form";
import { PaymentBreakdown } from "./payment-breakdown";

/**
 * /admin/personalizados (TF-53): crear un plan personalizado y su link de pago desde el celular.
 * Al crearlo se ve el desglose, «Copiar link de pago» y el enlace al editor de rutinas del plan.
 */
export function NewCustomPlanView() {
  // Cada plan creado vuelve a montar el formulario vacío con «Crear otro».
  const [created, setCreated] = useState<CustomPlan | null>(null);
  const [round, setRound] = useState(0);

  return (
    <div className="flex flex-col gap-6 px-4 py-6 lg:px-8 lg:py-10">
      <div className="flex flex-col gap-2">
        {/* En celular, el título ya está en la barra superior de AdminShell. */}
        <h1 className="font-display text-display-2 tracking-[0.01em] max-lg:sr-only">
          Plan personalizado
        </h1>
        <p className="text-muted-foreground max-w-prose text-sm">
          Elige al alumno, escribe el nombre y el precio: se crea el plan vacío y un link de pago de
          Wompi de un solo uso para enviárselo.
        </p>
      </div>
      {created ? (
        <CreatedPlan
          plan={created}
          onAnother={() => {
            setCreated(null);
            setRound((n) => n + 1);
          }}
        />
      ) : (
        <CustomPlanForm key={round} onCreated={setCreated} />
      )}
    </div>
  );
}

function CreatedPlan({ plan, onAnother }: { plan: CustomPlan; onAnother: () => void }) {
  const linkId = useId();
  return (
    <section
      aria-labelledby={`${linkId}-titulo`}
      className="border-border flex w-full max-w-md flex-col gap-5 rounded-lg border p-4 sm:p-6"
    >
      <div className="flex flex-col gap-1">
        <p
          id={`${linkId}-titulo`}
          role="status"
          className="text-success flex items-center gap-2 font-medium"
        >
          <CircleCheck className="size-5 shrink-0" aria-hidden />
          Link de pago listo
        </p>
        <p className="text-lg font-semibold break-words">{plan.name}</p>
        {plan.student ? (
          <p className="text-muted-foreground text-sm break-all">
            {plan.student.name} · <span className="font-mono">{plan.student.publicId}</span>
          </p>
        ) : null}
      </div>

      <PaymentBreakdown plan={plan} />

      {plan.paymentLinkUrl ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor={linkId}>Link de pago</Label>
            <Input
              id={linkId}
              readOnly
              value={plan.paymentLinkUrl}
              onFocus={(event) => event.currentTarget.select()}
              className="font-mono text-sm"
              aria-describedby={plan.paymentLinkExpiresAt ? `${linkId}-vence` : undefined}
            />
            {plan.paymentLinkExpiresAt ? (
              <p id={`${linkId}-vence`} className="text-muted-foreground text-sm">
                Vence el {formatDateTime(plan.paymentLinkExpiresAt)} y sirve para un solo pago.
              </p>
            ) : null}
          </div>
          <CopyLinkButton url={plan.paymentLinkUrl} />
        </div>
      ) : (
        <p className="text-muted-foreground text-sm">
          El link ya no se puede pagar. Revisa el estado del plan en la lista.
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <Link
          href={editorPath(plan.id)}
          className={buttonVariants({ variant: "outline", className: "w-full sm:w-fit" })}
        >
          <PenLine aria-hidden />
          Armar las rutinas
        </Link>
        <Button type="button" variant="ghost" className="w-full sm:w-fit" onClick={onAnother}>
          <Plus aria-hidden />
          Crear otro
        </Button>
      </div>
      {plan.orderReference ? (
        <p className="text-muted-foreground text-xs">
          Orden <span className="font-mono">{plan.orderReference}</span>
        </p>
      ) : null}
    </section>
  );
}
