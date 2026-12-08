"use client";

import { ChevronDown, LoaderCircle, LogOut, MonitorSmartphone } from "lucide-react";
import { useRef, useState, type MouseEvent } from "react";
import { toast } from "sonner";

import { errorMessage } from "@/shared/lib/error-messages";
import { isSessionEnded } from "@/shared/lib/session-routes";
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
import { FieldError } from "@/shared/ui/field-error";
import { Skeleton } from "@/shared/ui/skeleton";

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
  const student = useStudent();
  const logout = useLogout();
  const revokeOthers = useRevokeOtherSessions();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  // Si la sesión ya terminó, el 401 global está llevando a /acceder: no se muestra un error.
  const revokeError =
    revokeOthers.isError && !isSessionEnded(revokeOthers.error)
      ? errorMessage(revokeOthers.error)
      : null;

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
          <Button ref={triggerRef} variant="ghost" className="max-w-[60vw] px-3 md:max-w-xs">
            {student.isPending ? (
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
          <DropdownMenuItem
            className="min-h-11 px-3"
            disabled={logout.isPending || logout.isSuccess}
            onSelect={handleLogout}
          >
            <LogOut aria-hidden />
            Cerrar sesión
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirmOpen} onOpenChange={handleConfirmOpenChange}>
        <AlertDialogContent
          className="dark"
          // Se abrió desde un ítem del menú, que ya no existe al cerrar: el foco vuelve al botón
          // del menú y no se pierde en el <body>.
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            triggerRef.current?.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>¿Cerrar sesión en tus otros dispositivos?</AlertDialogTitle>
            <AlertDialogDescription>
              Tendrás que volver a escribir tu código en los otros celulares o computadores. En este
              seguirás con la sesión abierta.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <FieldError id="revoke-others-error">{revokeError}</FieldError>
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
