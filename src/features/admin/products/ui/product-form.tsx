"use client";

import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { formatMonths } from "@/shared/domain/durations";
import { errorMessage } from "@/shared/lib/error-messages";
import { formatCop } from "@/shared/lib/format-cop";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/alert-dialog";
import { Button } from "@/shared/ui/button";
import { Checkbox } from "@/shared/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog";
import { FieldError } from "@/shared/ui/field-error";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

import {
  durationPriceField,
  hasChanges,
  hasDurations,
  hasIssues,
  MAX_PRICE_COP,
  MIN_PRICE_COP,
  parsePrice,
  PRICE_RANGE_MESSAGE,
  PRODUCT_TYPE_LABEL,
  productChanges,
  productFieldIssue,
  toProductDraft,
  validateProduct,
  type DurationDraft,
  type Product,
  type ProductDraft,
  type ProductField,
  type ProductIssues,
} from "../domain/product";

import { describeChanges } from "./describe-changes";
import { useUpdateProduct } from "./use-products";

const PRICE_ID = "producto-precio";
const DAYS_ID = "producto-duracion";

/** El `id` del control de cada campo (para el foco y los mensajes). */
function fieldId(field: ProductField, draft: ProductDraft): string {
  if (field === "price") return PRICE_ID;
  if (field === "accessDays") return DAYS_ID;
  // El aviso de la lista de duraciones lleva el foco a la primera «A la venta».
  if (field === "durations") return `producto-venta-${draft.durations[0]?.months ?? 0}`;
  return `producto-${field}`;
}

/** Los campos en el orden del formulario, para enfocar el primero con error. */
function fieldOrder(draft: ProductDraft): ProductField[] {
  if (draft.durations.length === 0) return ["price", "accessDays"];
  return [...draft.durations.map((duration) => durationPriceField(duration.months)), "durations"];
}

/**
 * Editar un producto (spec `ProductForm`): precio en COP, duración y si se vende; en un plan o el
 * pack, el precio de cada duración y cuáles están a la venta (politicas.md `DUR-1`, `DUR-6`).
 * «Revisar cambios» muestra qué cambia y pide confirmar antes del `PATCH` (UX.md: lo que afecta
 * la tienda se confirma). Un `INVALID_PRODUCT` de la API vuelve al campo que lo causó.
 */
export function ProductForm({
  product,
  onClose,
}: {
  product: Product | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={product !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-sm:top-auto max-sm:bottom-0 max-sm:max-w-none max-sm:translate-y-0 max-sm:rounded-b-none max-sm:pb-[calc(1rem+env(safe-area-inset-bottom))] sm:max-w-md"
        // Se abre sin DialogTrigger: el foco vuelve al «Editar» visible de ese producto.
        onCloseAutoFocus={(event) => {
          if (!product) return;
          const buttons = document.querySelectorAll<HTMLElement>(`[data-editar="${product.id}"]`);
          const visible = [...buttons].find((button) => button.offsetParent !== null) ?? buttons[0];
          if (!visible) return;
          event.preventDefault();
          visible.focus();
        }}
      >
        {product ? <FormBody product={product} onDone={onClose} /> : null}
      </DialogContent>
    </Dialog>
  );
}

/** Debajo del precio: lo que se cobra si está en el rango, el rango si no; el error va aparte. */
function priceHint(price: number | null, issue: string | undefined): string {
  if (price === null || issue) return "En pesos enteros, sin centavos.";
  if (price < MIN_PRICE_COP || price > MAX_PRICE_COP) return PRICE_RANGE_MESSAGE;
  return `Se cobra ${formatCop(price)}.`;
}

/**
 * Las 4 duraciones de un plan o el pack: «A la venta» y el precio de cada una, en una fila que
 * cabe a 360 px. Sus días son fijos (`DUR-3`): se muestran, no se editan.
 */
function DurationsEditor({
  product,
  durations,
  issues,
  onChange,
}: {
  product: Product;
  durations: DurationDraft[];
  issues: ProductIssues;
  onChange: (months: number, next: Partial<DurationDraft>) => void;
}) {
  return (
    <fieldset
      className="flex flex-col gap-3"
      aria-describedby={`producto-duraciones-ayuda${issues.durations ? " producto-duraciones-error" : ""}`}
    >
      <legend className="text-sm font-medium">Duraciones</legend>
      <p id="producto-duraciones-ayuda" className="text-muted-foreground -mt-1 text-sm">
        Marca las que se venden y pon el precio de cada una. Debe quedar al menos una.
      </p>
      {durations.map((duration) => {
        const label = formatMonths(duration.months);
        const days = product.options.find(
          (option) => option.months === duration.months,
        )?.accessDays;
        const priceField = durationPriceField(duration.months);
        const priceId = `producto-${priceField}`;
        const issue = issues[priceField];
        return (
          <div
            key={duration.months}
            className="grid grid-cols-[minmax(0,1fr)_8.5rem] items-start gap-x-3 gap-y-1"
          >
            <div className="flex min-h-11 items-center gap-3">
              <Checkbox
                id={`producto-venta-${duration.months}`}
                checked={duration.active}
                onCheckedChange={(checked) =>
                  onChange(duration.months, { active: checked === true })
                }
                aria-invalid={issues.durations ? true : undefined}
              />
              <label
                htmlFor={`producto-venta-${duration.months}`}
                className="flex flex-col text-sm leading-5"
              >
                <span className="font-medium">
                  {label}
                  <span className="sr-only">: a la venta</span>
                </span>
                {days ? <span className="text-muted-foreground">{days} días</span> : null}
              </label>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor={priceId} className="sr-only">
                Precio de {label} (COP)
              </Label>
              <Input
                id={priceId}
                inputMode="numeric"
                autoComplete="off"
                value={duration.price}
                onChange={(event) => onChange(duration.months, { price: event.target.value })}
                aria-invalid={issue ? true : undefined}
                aria-describedby={issue ? `${priceId}-error` : undefined}
                className="tabular-nums"
              />
            </div>
            {issue ? (
              <div className="col-span-2">
                <FieldError id={`${priceId}-error`}>{issue}</FieldError>
              </div>
            ) : null}
          </div>
        );
      })}
      <FieldError id="producto-duraciones-error">{issues.durations}</FieldError>
    </fieldset>
  );
}

function FormBody({ product, onDone }: { product: Product; onDone: () => void }) {
  const [draft, setDraft] = useState<ProductDraft>(() => toProductDraft(product));
  const [submitted, setSubmitted] = useState(false);
  const [serverIssues, setServerIssues] = useState<ProductIssues>({});
  const [confirming, setConfirming] = useState(false);
  const save = useUpdateProduct();

  const issues: ProductIssues = { ...(submitted ? validateProduct(draft) : {}), ...serverIssues };
  const changes = productChanges(draft, product);
  const price = parsePrice(draft.price);

  function edit(next: Partial<ProductDraft>) {
    setDraft((current) => ({ ...current, ...next }));
    setServerIssues({});
  }

  function editDuration(months: number, next: Partial<DurationDraft>) {
    setDraft((current) => ({
      ...current,
      durations: current.durations.map((duration) =>
        duration.months === months ? { ...duration, ...next } : duration,
      ),
    }));
    setServerIssues({});
  }

  function review(event: React.FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    // Un tope que la API ya rechazó cuenta igual hasta que se edite el campo.
    const found = { ...validateProduct(draft), ...serverIssues };
    const first = fieldOrder(draft).find((field) => found[field]);
    if (first) {
      document.getElementById(fieldId(first, draft))?.focus();
      return;
    }
    save.reset();
    setConfirming(true);
  }

  function confirm() {
    save.mutate(
      { product, draft },
      {
        onSuccess: (saved) => {
          setConfirming(false);
          toast.success(`${saved.name} actualizado`);
          onDone();
        },
        onError: (error) => {
          // Un tope de la API: el confirm se cierra y el error queda en su campo.
          const fieldIssue = productFieldIssue(error, product);
          if (!fieldIssue) return;
          setConfirming(false);
          setServerIssues(fieldIssue);
          const field = Object.keys(fieldIssue)[0] as ProductField;
          setTimeout(() => document.getElementById(fieldId(field, draft))?.focus());
        },
      },
    );
  }

  const confirmError =
    save.isError && !productFieldIssue(save.error, product) ? errorMessage(save.error) : null;

  return (
    <>
      <DialogHeader className="pr-10">
        <DialogTitle className="text-lg">Editar {product.name}</DialogTitle>
        <DialogDescription>
          {PRODUCT_TYPE_LABEL[product.type]} · <span className="font-mono">{product.slug}</span>
        </DialogDescription>
      </DialogHeader>
      <form noValidate onSubmit={review} className="flex flex-col gap-4">
        {hasDurations(product) ? (
          <DurationsEditor
            product={product}
            durations={draft.durations}
            issues={issues}
            onChange={editDuration}
          />
        ) : (
          <>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={PRICE_ID}>Precio (COP)</Label>
              <Input
                id={PRICE_ID}
                inputMode="numeric"
                autoComplete="off"
                value={draft.price}
                onChange={(event) => edit({ price: event.target.value })}
                aria-invalid={issues.price ? true : undefined}
                aria-describedby={`${PRICE_ID}-ayuda${issues.price ? ` ${PRICE_ID}-error` : ""}`}
              />
              <p id={`${PRICE_ID}-ayuda`} className="text-muted-foreground text-sm tabular-nums">
                {priceHint(price, issues.price)}
              </p>
              <FieldError id={`${PRICE_ID}-error`}>{issues.price}</FieldError>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={DAYS_ID}>Duración del acceso (días)</Label>
              <Input
                id={DAYS_ID}
                inputMode="numeric"
                autoComplete="off"
                value={draft.accessDays}
                onChange={(event) => edit({ accessDays: event.target.value })}
                aria-invalid={issues.accessDays ? true : undefined}
                aria-describedby={issues.accessDays ? `${DAYS_ID}-error` : undefined}
              />
              <FieldError id={`${DAYS_ID}-error`}>{issues.accessDays}</FieldError>
            </div>
          </>
        )}
        <div className="flex min-h-11 items-start gap-3 py-1">
          <Checkbox
            id="producto-activo"
            checked={draft.active}
            onCheckedChange={(checked) => edit({ active: checked === true })}
            className="mt-0.5"
          />
          <label htmlFor="producto-activo" className="flex flex-col gap-0.5 text-sm leading-6">
            <span className="font-medium">Activo</span>
            <span className="text-muted-foreground">
              Inactivo, no se vende: deja de salir en la tienda y no se puede comprar.
            </span>
          </label>
        </div>
        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={onDone}>
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={!hasChanges(changes) && !hasIssues(validateProduct(draft))}
          >
            Revisar cambios
          </Button>
        </DialogFooter>
      </form>

      <AlertDialog
        open={confirming}
        onOpenChange={(open) => {
          if (!open && !save.isPending) setConfirming(false);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Cambiar {product.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Vale para las compras nuevas: las órdenes ya creadas conservan su precio y su
              duración.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
            {describeChanges(changes, product).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <FieldError id="producto-confirmar-error">{confirmError}</FieldError>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={save.isPending}>Volver</AlertDialogCancel>
            {/* Button, no AlertDialogAction: el diálogo sigue abierto mientras se guarda. */}
            <Button onClick={confirm} disabled={save.isPending}>
              {save.isPending ? (
                <>
                  <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
                  Guardando…
                </>
              ) : (
                "Guardar cambios"
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
