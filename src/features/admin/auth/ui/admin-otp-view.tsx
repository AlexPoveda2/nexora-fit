import { AuthFrame } from "./auth-frame";
import { OtpForm } from "./otp-form";

/** `/admin/login?desafio=…` (paso 3): el código de 6 dígitos que llegó al correo. */
export function AdminOtpView({ challengeId }: { challengeId: string }) {
  return (
    <AuthFrame title="Escribe tu código">
      <OtpForm challengeId={challengeId} />
    </AuthFrame>
  );
}
