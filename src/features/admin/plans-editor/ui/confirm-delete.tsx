"use client";

import { LoaderCircle, Trash2 } from "lucide-react";
import { useRef, useState, type MouseEvent } from "react";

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
import { FieldError } from "@/shared/ui/field-error";

import { TreeButton } from "./tree-button";

type ConfirmDeleteProps = {
  /** Lo que lee el lector de pantalla en el botón de ícono («Borrar la semana 2»). */
  label: string;
  /** «¿Borrar la semana 2?» */
  title: string;
  description: string;
  /** El verbo del botón que confirma («Borrar semana»). */
  action: string;
  /** Otra edición se está guardando: el botón espera (sin perder el foco). */
  busy: boolean;
  /** Si falla, el diálogo sigue abierto con el error; si sale bien, se cierra. */
  onConfirm: () => Promise<unknown>;
  pending: boolean;
  error: string | null;
  onReset: () => void;
  /**
   * A dónde va el foco después de borrar: el botón que abrió el diálogo desaparece con su fila y
   * el foco caería al `body`.
   */
  focusAfterDelete: () => HTMLElement | null;
};

/** Botón de ícono `Trash2` que pide confirmación con `AlertDialog` (UX.md «Confirmaciones»). */
export function ConfirmDelete({
  label,
  title,
  description,
  action,
  busy,
  onConfirm,
  pending,
  error,
  onReset,
  focusAfterDelete,
}: ConfirmDeleteProps) {
  const [open, setOpen] = useState(false);
  const deleted = useRef(false);

  function handleConfirm(event: MouseEvent) {
    event.preventDefault();
    onConfirm().then(
      () => {
        deleted.current = true;
        setOpen(false);
      },
      () => undefined, // el error lo pinta `error`
    );
  }

  function handleCloseAutoFocus(event: Event) {
    if (!deleted.current) return;
    deleted.current = false;
    event.preventDefault();
    focusAfterDelete()?.focus();
  }

  function handleOpenChange(next: boolean) {
    if (pending) return;
    setOpen(next);
    if (!next) onReset();
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger asChild>
        <TreeButton variant="ghost" size="icon" aria-label={label} busy={busy}>
          <Trash2 aria-hidden />
        </TreeButton>
      </AlertDialogTrigger>
      <AlertDialogContent onCloseAutoFocus={handleCloseAutoFocus}>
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
