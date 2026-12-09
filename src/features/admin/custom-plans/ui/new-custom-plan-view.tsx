"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { BackLink } from "./back-link";
import { CustomPlanForm } from "./custom-plan-form";
import { customPlanPath } from "./paths";

/**
 * /admin/personalizados/nuevo (TF-53): crear un plan personalizado y su link de pago desde el
 * celular. Al crearlo se abre su detalle, con el desglose y «Copiar link de pago».
 */
export function NewCustomPlanView() {
  const router = useRouter();
  return (
    <div className="flex flex-col gap-4 px-4 py-6 lg:px-8 lg:py-10">
      <BackLink />
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-display-2 tracking-[0.01em]">Nuevo plan personalizado</h1>
        <p className="text-muted-foreground max-w-prose text-sm">
          Elige al alumno, escribe el nombre y el precio: se crea el plan vacío y un link de pago de
          Wompi de un solo uso para enviárselo.
        </p>
      </div>
      <CustomPlanForm
        onCreated={(plan) => {
          toast.success("Link de pago listo");
          // Sin volver al formulario con «atrás»: el plan ya existe.
          router.replace(customPlanPath(plan.id));
        }}
      />
    </div>
  );
}
