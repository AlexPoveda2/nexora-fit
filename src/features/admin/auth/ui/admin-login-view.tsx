import { AuthFrame } from "./auth-frame";
import { LoginForm } from "./login-form";

/** `/admin/login` sin token (paso 1): pedir el enlace al correo. */
export function AdminLoginView() {
  return (
    <AuthFrame title="Entrar al panel">
      <LoginForm />
    </AuthFrame>
  );
}
