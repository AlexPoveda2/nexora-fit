import { useId } from "react";

import { formatDateTime } from "@/shared/lib/format-date";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

import { CopyLinkButton } from "./copy-link-button";

/**
 * El link de pago en un campo de solo lectura, su vencimiento y «Copiar link de pago». Con
 * `renewalDays`, es el link de una renovación (politicas.md `PER-9`) y dice cuántos días suma.
 */
export function PaymentLinkPanel({
  url,
  expiresAt,
  renewalDays,
}: {
  url: string;
  expiresAt: string | null;
  renewalDays?: number;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <Label htmlFor={id}>{renewalDays ? "Link de renovación" : "Link de pago"}</Label>
        <Input
          id={id}
          readOnly
          value={url}
          onFocus={(event) => event.currentTarget.select()}
          className="font-mono text-sm"
          aria-describedby={expiresAt ? `${id}-vence` : undefined}
        />
        {expiresAt ? (
          <p id={`${id}-vence`} className="text-muted-foreground text-sm">
            Vence el {formatDateTime(expiresAt)} y sirve para un solo pago.
          </p>
        ) : null}
        {renewalDays ? (
          <p className="text-muted-foreground text-sm">
            Al pagarlo, se suman {renewalDays} días al vencimiento del alumno, sin volver a
            autorizar.
          </p>
        ) : null}
      </div>
      <CopyLinkButton url={url} />
    </div>
  );
}
