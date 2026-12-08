import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";

/** Error bajo un campo o al pie de un formulario (UX.md «Formularios»); sin contenido no se pinta. */
export function FieldError({ id, children }: { id: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="text-danger flex items-start gap-1.5 text-sm">
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      {children}
    </p>
  );
}
