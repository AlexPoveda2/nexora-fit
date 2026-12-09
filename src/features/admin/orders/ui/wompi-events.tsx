import { ShieldAlert } from "lucide-react";

import { formatCop } from "@/shared/lib/format-cop";
import { formatDateTime } from "@/shared/lib/format-date";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/shared/ui/accordion";
import { Badge } from "@/shared/ui/badge";

import {
  paymentMethodText,
  wompiEventOrigin,
  wompiStatusText,
  type WompiEvent,
} from "../domain/order";

/**
 * Los eventos de Wompi de la orden (contrato §10.5), del más viejo al más nuevo. Una firma inválida
 * se marca y **no** se lee como un pago: la firma de Wompi no cubre la referencia, y lo que dice el
 * cuerpo no está validado. Lo que se aplicó a la orden es `processed`.
 */
export function WompiEvents({ events, total }: { events: WompiEvent[]; total: number }) {
  return (
    <section aria-labelledby="wompi-titulo" className="flex flex-col gap-3">
      <h2 id="wompi-titulo" className="text-xl font-medium">
        Eventos de Wompi
      </h2>
      {events.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Wompi todavía no ha avisado nada de esta orden.
        </p>
      ) : (
        <>
          {total > events.length ? (
            <p className="text-muted-foreground text-sm">
              Se muestran los últimos {events.length} de {total}.
            </p>
          ) : null}
          <Accordion type="multiple" className="gap-3">
            {events.map((event) => (
              <EventItem key={event.id} event={event} />
            ))}
          </Accordion>
        </>
      )}
    </section>
  );
}

function EventItem({ event }: { event: WompiEvent }) {
  const facts = [
    event.status ? wompiStatusText(event.status) : null,
    event.amountCop !== null ? formatCop(event.amountCop) : null,
    event.paymentMethodType ? paymentMethodText(event.paymentMethodType) : null,
  ].filter(Boolean);

  return (
    <AccordionItem value={event.id} className="border-border rounded-lg border not-last:border-b">
      <AccordionTrigger className="gap-2 px-3 py-3 hover:no-underline md:px-4">
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-medium">{wompiEventOrigin(event)}</span>
            {event.checksumOk ? null : (
              <Badge variant="danger">
                <ShieldAlert aria-hidden />
                Firma inválida
              </Badge>
            )}
            <Badge variant={event.processed ? "success" : "neutral"}>
              {event.processed ? "Aplicado" : "No aplicado"}
            </Badge>
          </span>
          <span className="text-muted-foreground text-sm font-normal">
            {formatDateTime(event.receivedAt)}
            {facts.length > 0 ? ` · ${event.checksumOk ? "" : "Dice: "}${facts.join(" · ")}` : null}
          </span>
        </span>
      </AccordionTrigger>
      <AccordionContent className="flex flex-col gap-2 px-3 pb-4 md:px-4">
        {event.checksumOk ? null : (
          <p className="text-sm">
            La firma no es de Wompi: este evento no cuenta como un pago y no se aplicó.
          </p>
        )}
        {event.transactionId ? (
          <p className="text-muted-foreground text-sm [overflow-wrap:anywhere]">
            Transacción <span className="font-mono">{event.transactionId}</span>
          </p>
        ) : null}
        <pre className="bg-muted max-h-80 overflow-auto rounded-md p-3 font-mono text-xs">
          {JSON.stringify(event.payload, null, 2)}
        </pre>
      </AccordionContent>
    </AccordionItem>
  );
}
