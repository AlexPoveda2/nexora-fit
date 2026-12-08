import type { CaptchaCallbacks, CaptchaProvider, CaptchaTheme } from "@/shared/domain/ports";

// API de Turnstile en modo explícito (developers.cloudflare.com/turnstile). Solo lo que se usa.
type TurnstileRenderOptions = {
  sitekey: string;
  theme: CaptchaTheme;
  size: "flexible";
  language: string;
  callback: (token: string) => void;
  "expired-callback": () => void;
  "timeout-callback": () => void;
  "error-callback": () => void;
};

type Turnstile = {
  render(container: HTMLElement, options: TurnstileRenderOptions): string | undefined;
  remove(widgetId: string): void;
};

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/**
 * Adaptador de Cloudflare Turnstile (planeación front §5). Carga el script de Cloudflare la
 * primera vez que una página dibuja un captcha, sin librería (planeación front §4.1): las
 * páginas que no lo usan no lo descargan.
 */
export class TurnstileCaptchaProvider implements CaptchaProvider {
  private loading: Promise<Turnstile> | undefined;

  constructor(private readonly siteKey: string) {}

  render(
    container: HTMLElement,
    { theme }: { theme: CaptchaTheme },
    callbacks: CaptchaCallbacks,
  ): () => void {
    let widgetId: string | undefined;
    let removed = false;

    this.load()
      .then((turnstile) => {
        if (removed) return;
        widgetId = turnstile.render(container, {
          sitekey: this.siteKey,
          theme,
          // Ancho completo del contenedor (mínimo 300 px): el diseño lo pide a todo el ancho
          // justo encima del botón (UX.md del design system).
          size: "flexible",
          language: "es",
          callback: (token) => callbacks.onToken(token),
          "expired-callback": () => callbacks.onExpire(),
          "timeout-callback": () => callbacks.onExpire(),
          "error-callback": () => callbacks.onError(),
        });
      })
      .catch(() => {
        if (!removed) callbacks.onError();
      });

    return () => {
      removed = true;
      if (widgetId !== undefined) window.turnstile?.remove(widgetId);
    };
  }

  private load(): Promise<Turnstile> {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    this.loading ??= new Promise<Turnstile>((resolve, reject) => {
      // Cloudflare pide no cargar api.js dos veces: si otro proveedor (p. ej. un contenedor
      // nuevo tras Fast Refresh) ya lo está cargando, se espera ese mismo script.
      const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_URL}"]`);
      const script = existing ?? document.createElement("script");
      // Sin conexión, bloqueado o una respuesta que no es el script: se quita el intento para
      // que el próximo render lo vuelva a pedir.
      const fail = () => {
        script.remove();
        this.loading = undefined;
        reject(new Error("No se pudo cargar Turnstile"));
      };
      script.addEventListener("load", () => {
        if (window.turnstile) resolve(window.turnstile);
        else fail();
      });
      script.addEventListener("error", fail);
      if (!existing) {
        script.src = SCRIPT_URL;
        script.async = true;
        document.head.appendChild(script);
      }
    });
    return this.loading;
  }
}
