"use client";

import { LoaderCircle, Plus, X } from "lucide-react";
import { useRef, useState } from "react";

import { errorMessage } from "@/shared/lib/error-messages";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";

import { MAX_EXTRA_VIDEOS } from "../domain/plan-public";
import type { PlanTree } from "../domain/plan-tree";

import { useSetExtraVideos } from "./use-plans";
import { VideoPicker } from "./video-picker";

/**
 * Biblioteca extra del plan (planeación §7.6): videos que se ven en las técnicas y dan acceso a
 * quien tiene el plan aunque ningún ejercicio los use. Cada cambio se guarda al momento
 * (`PUT /admin/plans/{id}/extra-videos` con la lista completa), como las ediciones del árbol.
 */
export function ExtraVideos({ plan }: { plan: PlanTree }) {
  const [picking, setPicking] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const save = useSetExtraVideos(plan.id);
  const ids = plan.extraVideoIds;
  const full = ids.length >= MAX_EXTRA_VIDEOS;
  const titles = new Map(plan.videos.map((video) => [video.id, video.title]));

  function replace(next: string[]) {
    save.mutate(next);
  }

  return (
    <section aria-labelledby="videos-extra" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="videos-extra" ref={heading} tabIndex={-1} className="text-xl font-medium">
          Videos extra
        </h2>
        <p className="text-muted-foreground text-sm">
          Se ven en las técnicas del plan y quien lo tiene puede verlos, aunque ningún ejercicio los
          use. Los de los ejercicios ya cuentan: no hace falta agregarlos aquí.
        </p>
      </div>
      {ids.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Videos extra del plan">
          {ids.map((id) => (
            <li
              key={id}
              className="border-border bg-muted/40 flex min-h-11 max-w-full items-center gap-2 rounded-lg border pl-3"
            >
              <span className="flex min-w-0 flex-col py-1 text-sm">
                <span className="font-mono">{id}</span>
                {titles.get(id) ? (
                  <span className="text-muted-foreground truncate text-xs">{titles.get(id)}</span>
                ) : null}
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Quitar ${id} de los videos extra`}
                aria-disabled={save.isPending || undefined}
                onClick={() => {
                  if (save.isPending) return;
                  replace(ids.filter((other) => other !== id));
                  // La ficha se va: el foco no se pierde.
                  heading.current?.focus();
                }}
              >
                <X aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm">Sin videos extra.</p>
      )}
      <div className="flex flex-col items-start gap-2">
        <Button
          ref={addButton}
          variant="outline"
          disabled={full}
          aria-disabled={save.isPending || undefined}
          onClick={() => !save.isPending && setPicking(true)}
        >
          {save.isPending ? (
            <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
          ) : (
            <Plus aria-hidden />
          )}
          Agregar video extra
        </Button>
        {full ? (
          <p className="text-muted-foreground text-sm">
            El plan ya tiene {MAX_EXTRA_VIDEOS} videos extra, el máximo.
          </p>
        ) : null}
        <FieldError id="videos-extra-error">
          {save.isError ? errorMessage(save.error) : null}
        </FieldError>
      </div>
      <VideoPicker
        open={picking}
        onOpenChange={setPicking}
        title="Agregar video extra"
        description={`A la biblioteca de ${plan.name}. Busca por ID o título.`}
        selectedLabel="Ya está"
        sport={plan.sport}
        selectedIds={ids}
        onPick={(video) => replace([...ids, video.id])}
        returnFocus={() => addButton.current}
      />
    </section>
  );
}
