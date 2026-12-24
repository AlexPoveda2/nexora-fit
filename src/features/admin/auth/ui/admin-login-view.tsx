import { AuthFrame } from "./auth-frame";
import { LoginForm } from "./login-form";

/** `/admin/login`: correo y contraseña (politicas.md `ADM-3`). */
export function AdminLoginView() {
  return (
    <AuthFrame title="Entrar al panel">
      <LoginForm />
    </AuthFrame>
  );
}
