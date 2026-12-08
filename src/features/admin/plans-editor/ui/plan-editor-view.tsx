"use client";

import { FileQuestion } from "lucide-react";
import Link from "next/link";

import { AppError } from "@/shared/domain/errors";
import { errorMessage } from "@/shared/lib/error-messages";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Skeleton } from "@/shared/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";

import type { PlanTree } from "../domain/plan-tree";

import { BackLink } from "./back-link";
import { PLANS_PATH } from "./paths";
import { PlanPublicSection } from "./plan-public-section";
import { PlanTreeEditor } from "./plan-tree-editor";
import { usePlan } from "./use-plans";

/** Un id que no es un plan: no existe (404) o ni siquiera tiene forma de id (422). */
const isMissingPlan = (error: unknown) =>
  error instanceof AppError && (error.code === "NOT_FOUND" || error.code === "VALIDATION_ERROR");

/** /admin/planes/[id] (TF-35): el árbol del plan con sus semanas y días. */
export function PlanEditorView({ id }: { id: string }) {
  const plan = usePlan(id);

  return (
    <div className="flex flex-col gap-4 px-4 py-6 lg:px-8 lg:py-10">
      <BackLink href={PLANS_PATH}>Planes</BackLink>
      {/* Con el árbol ya cargado, un refetch fallido en segundo plano no tapa el editor. */}
      {plan.data ? (
        <PlanEditorContent plan={plan.data} />
      ) : plan.isPending ? (
        <EditorSkeleton />
      ) : isMissingPlan(plan.error) ? (
        <EmptyState
          icon={FileQuestion}
          title="Este plan no existe"
          action={
            <Button asChild variant="outline">
              <Link href={PLANS_PATH}>Ver los planes</Link>
            </Button>
          }
        />
      ) : (
        <ErrorState message={errorMessage(plan.error)} onRetry={() => void plan.refetch()} />
      )}
    </div>
  );
}

function PlanEditorContent({ plan }: { plan: PlanTree }) {
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-muted-foreground font-mono text-sm">
            {plan.sport} · {plan.slug}
          </p>
          {plan.isCustom ? <Badge variant="outline">Personalizado</Badge> : null}
          {plan.published ? null : <Badge variant="warning">Sin publicar</Badge>}
        </div>
        <h1 className="font-display text-display-2 tracking-[0.01em] break-words">{plan.name}</h1>
      </header>
      {/* Las dos pestañas quedan montadas: cambiar de una a otra no pierde lo escrito. */}
      <Tabs defaultValue="rutinas" className="gap-6">
        <TabsList className="w-full sm:w-fit">
          <TabsTrigger value="rutinas">Rutinas</TabsTrigger>
          <TabsTrigger value="publica">Página pública</TabsTrigger>
        </TabsList>
        <TabsContent value="rutinas" forceMount className="data-[state=inactive]:hidden">
          <section aria-labelledby="plan-rutinas" className="flex flex-col gap-2">
            {/* La pestaña ya lo dice a la vista; el título queda para navegar por encabezados. */}
            <h2 id="plan-rutinas" className="sr-only">
              Rutinas
            </h2>
            <PlanTreeEditor plan={plan} />
          </section>
        </TabsContent>
        <TabsContent value="publica" forceMount className="data-[state=inactive]:hidden">
          <PlanPublicSection plan={plan} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function EditorSkeleton() {
  return (
    <div className="flex max-w-3xl flex-col gap-4" aria-busy aria-label="Cargando el plan">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-12 w-1/2" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
    </div>
  );
}
