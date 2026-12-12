"use client";

import { useEffect } from "react";

import { reportError } from "@/shared/infrastructure/observability/report-error";
import { errorMessage } from "@/shared/lib/error-messages";
import { ErrorState } from "@/shared/ui/error-state";

import "./globals.css";

// Errores del layout raíz (issue #186): error.tsx no los atrapa porque vive dentro de ese layout.
// Reemplaza todo el documento, por eso trae su <html> y <body>, sin las fuentes ni los providers.
export default function RootLayoutError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportError(error);
    console.error(error);
  }, [error]);

  return (
    <html lang="es">
      <body>
        <main className="flex min-h-screen items-center justify-center">
          <ErrorState message={errorMessage(error)} onRetry={reset} />
        </main>
      </body>
    </html>
  );
}
