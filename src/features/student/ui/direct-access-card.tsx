import { MessageCircle } from "lucide-react";
import Link from "next/link";

import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { buttonVariants } from "@/shared/ui/button";

import {
  daysLeftLabel,
  isExpired,
  isRunningOut,
  type DirectAccessStatus,
} from "../domain/overview";

/**
 * «Habla con Sam» (spec `DirectAccessCard`) con los días restantes: insignia `warning` con 3 o
 * menos. El cuestionario y el botón de WhatsApp llegan con TF-51/TF-52: el número de Sam solo lo
 * entrega `GET /me/direct-access` (`whatsapp_url`) a quien pagó y llenó el cuestionario.
 */
export function DirectAccessCard({ status }: { status: DirectAccessStatus }) {
  return (
    <article
      aria-labelledby="acceso-directo-titulo"
      className="bg-card text-card-foreground flex flex-col gap-3 rounded-lg border p-4 md:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageCircle className="size-5 shrink-0" aria-hidden />
          <h2 id="acceso-directo-titulo" className="text-xl font-semibold">
            Habla con Sam
          </h2>
        </div>
        <Badge variant={isRunningOut(status) ? "warning" : "neutral"}>
          {daysLeftLabel(status)}
        </Badge>
      </div>
      {!isExpired(status) ? (
        <p className="text-muted-foreground text-sm">
          Tienes acceso directo: chat con Sam para armar tu plan personalizado.
        </p>
      ) : (
        <>
          <p className="text-muted-foreground text-sm">
            Tu acceso directo venció. Si quieres seguir hablando con Sam, puedes volver a tomarlo.
          </p>
          <Link
            href="/acceso-directo"
            className={cn(buttonVariants({ variant: "outline" }), "w-full sm:w-fit")}
          >
            Ver el acceso directo
          </Link>
        </>
      )}
    </article>
  );
}
