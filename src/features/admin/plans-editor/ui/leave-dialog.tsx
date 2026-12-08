"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/alert-dialog";

import type { useLeaveGuard } from "./use-leave-guard";

/** «¿Salir sin guardar?» de `useLeaveGuard` (UX.md: salir con cambios pide confirmación). */
export function LeaveDialog({
  guard,
  description,
}: {
  guard: ReturnType<typeof useLeaveGuard>;
  description: string;
}) {
  return (
    <AlertDialog open={guard.pendingHref !== null} onOpenChange={(open) => !open && guard.stay()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Salir sin guardar?</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Seguir editando</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={guard.leave}>
            Salir sin guardar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
