import type { ReactNode } from "react";

/**
 * Marco de las pantallas de entrada al panel (spec LoginForm · OtpForm): tema claro, una columna
 * centrada `max-w-sm`, con el logo y el título arriba.
 */
export function AuthFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="bg-background text-foreground min-h-svh px-4 py-10 md:py-16">
      <div className="mx-auto flex w-full max-w-sm flex-col gap-6">
        <p className="font-display text-2xl tracking-wide uppercase" aria-hidden>
          Nexora Fit
        </p>
        <h1 className="font-display text-display-3 tracking-[0.01em]">{title}</h1>
        {children}
      </div>
    </main>
  );
}
