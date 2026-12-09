import { useId } from "react";

import { formatDateTime } from "@/shared/lib/format-date";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

import { CopyLinkButton } from "./copy-link-button";

/** El link de pago en un campo de solo lectura, su vencimiento y «Copiar link de pago». */
export function PaymentLinkPanel({ url, expiresAt }: { url: string; expiresAt: string | null }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <Label htmlFor={id}>Link de pago</Label>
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
      </div>
      <CopyLinkButton url={url} />
    </div>
  );
}
