"use client";

import { CircleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { CaptchaProvider, CaptchaTheme } from "@/shared/domain/ports";

type CaptchaProps = {
  /** Viene del contenedor (`useContainer().captcha`): shared/ui no conoce la implementación. */
  provider: CaptchaProvider;
  /** Tema de la sección donde va (spec Captcha de COMPONENTES.md). */
  theme?: CaptchaTheme;
  /** Token listo para enviar, o `null` mientras no hay uno válido (vencido o con error). */
  onTokenChange: (token: string | null) => void;
};

/**
 * Turnstile en modo `managed`, a todo el ancho y justo encima del botón de enviar (UX.md del
 * design system). Un token sirve para una sola petición: tras enviar, el formulario monta un
 * captcha nuevo cambiando su `key`.
 */
export function Captcha({ provider, theme = "light", onTokenChange }: CaptchaProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  // El efecto depende solo del proveedor y el tema: un callback nuevo en cada render del padre
  // no debe volver a dibujar el desafío (la persona perdería el que ya resolvió).
  const onTokenChangeRef = useRef(onTokenChange);
  useEffect(() => {
    onTokenChangeRef.current = onTokenChange;
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const remove = provider.render(
      container,
      { theme },
      {
        onToken: (token) => {
          setFailed(false);
          onTokenChangeRef.current(token);
        },
        onExpire: () => onTokenChangeRef.current(null),
        onError: () => {
          setFailed(true);
          onTokenChangeRef.current(null);
        },
      },
    );
    return () => {
      remove();
      // El token del widget que se quita ya no sirve (o ya se gastó al enviar): el formulario no
      // debe volver a mandarlo mientras el captcha nuevo entrega el suyo.
      onTokenChangeRef.current(null);
      setFailed(false);
    };
  }, [provider, theme]);

  return (
    <div className="flex flex-col gap-2">
      {/* 65 px es el alto del widget de Turnstile: se reserva para que el botón no salte. */}
      <div ref={containerRef} className="min-h-[65px] w-full leading-none" data-slot="captcha" />
      {failed ? (
        <p role="alert" className="text-danger flex items-start gap-1.5 text-sm">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          No pudimos completar la verificación de seguridad. Si no se resuelve sola en unos
          segundos, revisa tu conexión y recarga la página.
        </p>
      ) : null}
    </div>
  );
}
