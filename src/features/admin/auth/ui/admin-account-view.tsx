import { ChangePasswordForm } from "./change-password-form";

/** `/admin/cuenta`: cambiar la contraseña del panel (`ADM-3`). */
export function AdminAccountView() {
  return (
    <div className="flex flex-col gap-6 px-4 py-6 lg:px-8 lg:py-10">
      <div className="flex flex-col gap-2">
        {/* En celular, el título ya está en la barra superior de AdminShell. */}
        <h1 className="font-display text-display-2 tracking-[0.01em] max-lg:sr-only">Mi cuenta</h1>
        <p className="text-muted-foreground max-w-prose text-sm">
          Cambia la contraseña con la que entras al panel. Si la olvidaste, cierra sesión y usa
          «¿Olvidaste tu contraseña?».
        </p>
      </div>
      <ChangePasswordForm />
    </div>
  );
}
