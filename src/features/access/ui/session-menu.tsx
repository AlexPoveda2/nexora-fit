"use client";

import { ChevronDown, LoaderCircle, LogOut, MonitorSmartphone } from "lucide-react";
import { useState, type MouseEvent } from "react";
import { toast } from "sonner";

import { errorMessage } from "@/shared/lib/error-messages";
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
import { Button } from "@/shared/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { Skeleton } from "@/shared/ui/skeleton";

import { FieldError } from "./field-error";
import { useLogout, useRevokeOtherSessions } from "./use-session-actions";
import { useStudent } from "./use-student";

export const OTHER_SESSIONS_CLOSED = "Cerramos tu sesión en los otros dispositivos.";

/**
 * Menú de la sesión del alumno (spec SessionMenu): `ghost` con el nombre y `ChevronDown`, con
 * «Cerrar sesión en otros dispositivos» (confirma con `AlertDialog`: no se puede deshacer) y
 * «Cerrar sesión» (directo: es reversible, se vuelve a entrar con el código). El menú y el diálogo
 * se abren en un portal fuera del layout, así que llevan `dark` para seguir el tema del área.
 */
export function SessionMenu() {
  const logout = useLogout();
  const loggingOut = logout.isPending || logout.isSuccess;
  const student = useStudent({ enabled: !loggingOut });
  const revokeOthers = useRevokeOtherSessions();
  const [confirmOpen, setConfirmOpen] = useState(false);

  function handleLogout() {
    logout.mutate(undefined, { onError: (error) => toast.error(errorMessage(error)) });
  }

  function handleConfirmRevoke(event: MouseEvent) {
    // El diálogo sigue abierto mientras la API responde; se cierra solo si salió bien.
    event.preventDefault();
    revokeOthers.mutate(undefined, {
      onSuccess: () => {
        setConfirmOpen(false);
        toast.success(OTHER_SESSIONS_CLOSED);
      },
    });
  }

  function handleConfirmOpenChange(open: boolean) {
    if (revokeOthers.isPending) return;
    setConfirmOpen(open);
    if (!open) revokeOthers.reset();
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="max-w-[60vw] px-3 md:max-w-xs">
            {student.isLoading ? (
              <>
                <Skeleton className="h-4 w-20" aria-hidden />
                <span className="sr-only">Tu cuenta</span>
              </>
            ) : (
              <span className="truncate">{student.data?.name ?? "Tu cuenta"}</span>
            )}
            <ChevronDown aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="dark w-auto max-w-[calc(100vw-2rem)] min-w-64">
          {student.data ? (
            <>
              <DropdownMenuLabel className="flex flex-col gap-0.5 px-3 py-2">
                <span className="text-foreground truncate text-sm">{student.data.name}</span>
                <span className="truncate font-normal">{student.data.email}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
            </>
          ) : null}
          <DropdownMenuItem className="min-h-11 px-3" onSelect={() => setConfirmOpen(true)}>
            <MonitorSmartphone aria-hidden />
            Cerrar sesión en otros dispositivos
          </DropdownMenuItem>
          <DropdownMenuItem className="min-h-11 px-3" disabled={loggingOut} onSelect={handleLogout}>
            <LogOut aria-hidden />
            Cerrar sesión
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirmOpen} onOpenChange={handleConfirmOpenChange}>
        <AlertDialogContent className="dark">
          <AlertDialogHeader>
            <AlertDialogTitle>¿Cerrar sesión en tus otros dispositivos?</AlertDialogTitle>
            <AlertDialogDescription>
              Tendrás que volver a escribir tu código en los otros celulares o computadores. En este
              seguirás con la sesión abierta.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <FieldError id="revoke-others-error">
            {revokeOthers.isError ? errorMessage(revokeOthers.error) : null}
          </FieldError>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={revokeOthers.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={revokeOthers.isPending}
              onClick={handleConfirmRevoke}
            >
              {revokeOthers.isPending ? (
                <>
                  <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
                  Cerrando…
                </>
              ) : (
                "Cerrar otras sesiones"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
