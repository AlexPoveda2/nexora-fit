import { ChevronDown, Mail } from "lucide-react";

/**
 * «¿Dónde está mi código?» (issue #188): cómo se ve el correo que lo trae, con el asunto y el
 * formato reales (plantilla access_code del back). Plegado por defecto: no compite con el
 * formulario. Sin JavaScript (<details>).
 */
export function CodeHelp() {
  return (
    <details className="group bg-muted/50 rounded-lg border">
      <summary className="focus-visible:ring-ring flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-4 py-2 text-sm font-semibold outline-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden">
        ¿Dónde está mi código?
        <ChevronDown
          className="text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
          aria-hidden
        />
      </summary>
      <div className="flex flex-col gap-4 px-4 pb-4 text-sm">
        <p className="text-muted-foreground">
          Te lo enviamos al correo con el que compraste, apenas se aprobó el pago. Búscalo así:
        </p>
        {/* Maqueta del correo: solo ilustra, no es un correo real. */}
        <figure className="bg-background rounded-md border p-4 shadow-xs">
          <figcaption className="flex items-start gap-3 border-b pb-3">
            <Mail className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden />
            <span className="flex min-w-0 flex-col">
              <span className="font-semibold">Nexora Fit</span>
              <span className="text-muted-foreground">Tu acceso a Nexora Fit</span>
            </span>
          </figcaption>
          <div className="flex flex-col items-center gap-2 pt-3">
            <span className="text-muted-foreground text-xs">Tu código de acceso</span>
            <span className="bg-muted rounded-md px-3 py-1.5 font-mono text-base font-semibold tracking-[0.12em]">
              NXF-XXXX-XXXX
            </span>
          </div>
        </figure>
        <ul className="text-muted-foreground flex list-disc flex-col gap-1 pl-5">
          <li>
            Si alguna vez recuperaste tu acceso, el más reciente llega como «Recupera tu acceso a
            Nexora Fit».
          </li>
          <li>
            Copia el código y pégalo aquí. El botón{" "}
            <span className="text-foreground font-medium">«Entrar ahora»</span> del correo también
            te trae a esta página.
          </li>
          <li>Si no lo ves, revisa Spam o Promociones.</li>
          <li>
            La referencia de tu orden (NXF y 6 caracteres) no es tu código: el código tiene dos
            grupos de 4.
          </li>
        </ul>
      </div>
    </details>
  );
}
