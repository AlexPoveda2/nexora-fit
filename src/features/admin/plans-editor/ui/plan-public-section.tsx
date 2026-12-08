"use client";

import { useCallback, useState } from "react";

import type { PlanTree } from "../domain/plan-tree";

import { ExtraVideos } from "./extra-videos";
import { LeaveDialog } from "./leave-dialog";
import { LevelSummaryForm } from "./level-summary-form";
import { PlanPublicForm } from "./plan-public-form";
import { useLeaveGuard } from "./use-leave-guard";

/**
 * «Página pública» del editor de planes (TF-39): los datos del plan, el resumen de cada nivel y la
 * biblioteca extra. Si algún formulario tiene cambios sin guardar, salir pide confirmación.
 */
export function PlanPublicSection({ plan }: { plan: PlanTree }) {
  const [dirtyForms, setDirtyForms] = useState<ReadonlySet<string>>(() => new Set());
  const guard = useLeaveGuard(dirtyForms.size > 0);
  const markDirty = useCallback(
    (form: string, dirty: boolean) =>
      setDirtyForms((current) => {
        if (current.has(form) === dirty) return current;
        const next = new Set(current);
        if (dirty) next.add(form);
        else next.delete(form);
        return next;
      }),
    [],
  );
  const onPlanDirty = useCallback((dirty: boolean) => markDirty("plan", dirty), [markDirty]);

  return (
    <div className="flex flex-col gap-10">
      <section aria-labelledby="datos-publicos" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="datos-publicos" className="text-xl font-medium">
            Datos públicos
          </h2>
          <p className="text-muted-foreground text-sm">
            Lo que se ve en la página del deporte, antes de comprar.
          </p>
        </div>
        <PlanPublicForm plan={plan} onDirtyChange={onPlanDirty} />
      </section>

      <section aria-labelledby="resumen-niveles" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="resumen-niveles" className="text-xl font-medium">
            Resumen de los niveles
          </h2>
          <p className="text-muted-foreground text-sm">
            «4 semanas · 3 días · 50 min» y el logro de cada nivel en la página del deporte.
          </p>
        </div>
        {plan.levels.map((level) => (
          <LevelSummaryForm
            key={level.id}
            plan={plan}
            level={level}
            onDirtyChange={(dirty) => markDirty(level.id, dirty)}
          />
        ))}
      </section>

      <ExtraVideos plan={plan} />

      <LeaveDialog
        guard={guard}
        description="Hay datos públicos sin guardar y se pierden si sales ahora."
      />
    </div>
  );
}
