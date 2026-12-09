import { TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

import { Container } from "@/shared/ui/container";

type LegalDocumentProps = {
  title: string;
  /**
   * El texto definitivo (validado por contador o abogado, planeación §13), o `null` mientras no
   * llegue: entonces se muestra el aviso «Texto pendiente de Sam».
   */
  content: ReactNode | null;
};

// Plantilla común de las páginas legales (TF-62): título, cuerpo en `max-w-prose` (VISUAL.md del
// design system) o el aviso de texto pendiente. El front no redacta texto legal: lo entrega Sam.
export function LegalDocument({ title, content }: LegalDocumentProps) {
  return (
    <Container className="py-12 md:py-16">
      <article aria-labelledby="legal-titulo" className="max-w-prose">
        <h1 id="legal-titulo" className="font-display text-display-1 tracking-[0.01em]">
          {title}
        </h1>
        {content === null ? (
          <div
            role="note"
            className="border-warning/40 bg-warning/10 mt-8 flex gap-3 rounded-md border p-4"
          >
            <TriangleAlert aria-hidden className="text-warning mt-0.5 size-5 shrink-0" />
            <div>
              <p className="font-medium">Texto pendiente de Sam</p>
              <p className="text-muted-foreground mt-1">
                El texto de este documento está en revisión y se publicará aquí.
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-8 space-y-4 text-base leading-relaxed">{content}</div>
        )}
      </article>
    </Container>
  );
}
