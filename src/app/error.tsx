"use client";

import { useEffect } from "react";

import { reportError } from "@/shared/infrastructure/observability/report-error";
import { errorMessage } from "@/shared/lib/error-messages";
import { ErrorState } from "@/shared/ui/error-state";

// Límite de errores de toda la app (guía front §15.1): el error va a Sentry (issue #186) y a la
// consola, para no perder la traza en local, donde no hay Sentry.
export default function GlobalError({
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
    <div className="flex min-h-[60vh] items-center justify-center">
      <ErrorState message={errorMessage(error)} onRetry={reset} />
    </div>
  );
}
