import { AuthFrame } from "./auth-frame";
import { OtpForm } from "./otp-form";

/**
 * `/admin/login?desafio=…`: el código del mes que llegó al correo (primer ingreso del mes en este
 * dispositivo).
 */
export function AdminOtpView({ challengeId }: { challengeId: string }) {
  return (
    <AuthFrame title="Escribe tu código">
      <OtpForm challengeId={challengeId} />
    </AuthFrame>
  );
}
