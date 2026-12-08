"use client";

import { LoaderCircle, Trash2 } from "lucide-react";
import { useState, type MouseEvent } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/shared/ui/alert-dialog";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";

type ConfirmDeleteProps = {
  /** Lo que lee el lector de pantalla en el botón de ícono («Borrar la semana 2»). */
  label: string;
  /** «¿Borrar la semana 2?» */
  title: string;
  description: string;
  /** El verbo del botón que confirma («Borrar semana»). */
  action: string;
  disabled?: boolean;
  /** Si falla, el diálogo sigue abierto con el error; si sale bien, se cierra. */
  onConfirm: () => Promise<unknown>;
  pending: boolean;
  error: string | null;
  onReset: () => void;
};

/** Botón de ícono `Trash2` que pide confirmación con `AlertDialog` (UX.md «Confirmaciones»). */
export function ConfirmDelete({
  label,
  title,
  description,
  action,
  disabled,
  onConfirm,
  pending,
  error,
  onReset,
}: ConfirmDeleteProps) {
  const [open, setOpen] = useState(false);

  function handleConfirm(event: MouseEvent) {
    event.preventDefault();
    onConfirm().then(
      () => setOpen(false),
      () => undefined, // el error lo pinta `error`
    );
  }

  function handleOpenChange(next: boolean) {
    if (pending) return;
    setOpen(next);
    if (!next) onReset();
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={label} disabled={disabled}>
          <Trash2 aria-hidden />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <FieldError id="confirmar-borrado-error">{open ? error : null}</FieldError>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={pending} onClick={handleConfirm}>
            {pending ? (
              <>
                <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
                Borrando…
              </>
            ) : (
              action
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
