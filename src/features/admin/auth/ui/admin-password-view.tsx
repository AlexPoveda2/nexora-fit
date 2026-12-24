"use client";

import { useState } from "react";

import { errorMessage } from "@/shared/lib/error-messages";
import { AppError } from "@/shared/domain/errors";
import { ErrorState } from "@/shared/ui/error-state";

import { AuthFrame } from "./auth-frame";
import { ForgotPasswordForm } from "./forgot-password-form";
import { ResetPasswordForm } from "./reset-password-form";

/**
 * `/admin/contrasena`: sin token, pedir el enlace al correo («¿Olvidaste tu contraseña?», también
 * la primera vez); con `?token=…` (el enlace del correo), escribir la contraseña nueva. Si el
 * enlace ya no sirve, se explica y se ofrece pedir otro en la misma pantalla.
 */
export function AdminPasswordView({ token }: { token?: string }) {
  const [linkRejected, setLinkRejected] = useState(false);

  if (!token) {
    return (
      <AuthFrame title="Tu contraseña">
        <ForgotPasswordForm />
      </AuthFrame>
    );
  }

  if (linkRejected) {
    return (
      <AuthFrame title="Pide un enlace nuevo">
        <ErrorState message={errorMessage(new AppError("INVALID_TOKEN", 401))} className="py-2" />
        <ForgotPasswordForm />
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title="Crea tu contraseña">
      <ResetPasswordForm token={token} onLinkRejected={() => setLinkRejected(true)} />
    </AuthFrame>
  );
}
