import { errorMessage } from "@/shared/lib/error-messages";

import type { PlansEditorRepository } from "../application/ports";
import type { PlanTree } from "../domain/plan-tree";

import { usePlanEdit } from "./use-plans";

/** Una edición del árbol, con la clave del elemento que la pidió («week:<id>:remove»). */
type TreeEdit = { key: string; run: (repository: PlansEditorRepository) => Promise<PlanTree> };

/**
 * Las ediciones del árbol van de una en una: cada respuesta trae el árbol entero y dos a la vez se
 * pisarían en pantalla. `busy` apaga los demás botones mientras tanto, y el error se muestra junto
 * al elemento que lo pidió (UX.md «Error de una acción»), no en un aviso.
 */
export function useTreeEdits(planId: string) {
  const mutation = usePlanEdit(planId, (repository, edit: TreeEdit) => edit.run(repository));
  const key = mutation.variables?.key;

  return {
    busy: mutation.isPending,
    run: (edit: TreeEdit) => mutation.mutateAsync(edit),
    isPending: (target: string) => mutation.isPending && key === target,
    errorFor: (target: string) =>
      mutation.isError && key === target ? errorMessage(mutation.error) : null,
    /** Limpia el error solo si es de `target`: no borra el de otro elemento. */
    reset: (target: string) => {
      if (key === target) mutation.reset();
    },
  };
}

export type TreeEdits = ReturnType<typeof useTreeEdits>;
