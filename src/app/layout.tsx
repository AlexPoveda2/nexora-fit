import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Inter } from "next/font/google";
import type { ReactNode } from "react";

import { Providers } from "@/core/providers";
import { indexable, siteUrl } from "@/shared/infrastructure/site";
import { Toaster } from "@/shared/ui/sonner";

import "./globals.css";

// Bebas Neue (títulos) e Inter (texto) con next/font: sin <link> a Google Fonts (design
// system, docs/ADOPCION.md). Las variables alimentan --font-display y --font-sans en globals.css.
const bebasNeue = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-bebas-neue",
  display: "swap",
});
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

const description =
  "Planes de boxeo, calistenia, running y gimnasio con videos de técnica y rutinas listas para seguir.";

// Open Graph para que el link compartido en Instagram se vea bien (guía front §9.5). Las
// páginas públicas ponen el suyo con publicPageMetadata; la imagen por defecto es
// opengraph-image.tsx. `metadataBase` vuelve absolutas las URL de Open Graph y canonical.
// Hasta el lanzamiento (NEXT_PUBLIC_INDEXABLE), además de robots.txt, cada página lleva noindex:
// robots.txt solo impide rastrear, y una URL enlazada desde otro sitio igual puede aparecer.
export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: "Nexora Fit",
  description,
  openGraph: { title: "Nexora Fit", description, type: "website", locale: "es_CO" },
  ...(!indexable && { robots: { index: false, follow: false } }),
};

// viewport-fit=cover (#134): sin esto iOS Safari reporta env(safe-area-inset-*) como 0 y las
// barras fijas de abajo (BuyBar, navegación del panel) quedan pegadas al indicador de inicio.
// Con cover la página llega a los bordes de la pantalla, así que el <body> se aparta de la muesca
// en horizontal (px-safe) y cada elemento fijo hace lo mismo por su cuenta.
export const viewport: Viewport = { viewportFit: "cover" };

// El <body> reserva el alto de la BuyBar fija de /planes/[deporte] («Elementos fijos» de
// VISUAL.md del design system) solo cuando está en la página y por debajo de lg, para que no
// tape el final del footer.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-CO" className={`${bebasNeue.variable} ${inter.variable}`}>
      <body className="px-safe max-lg:has-[[data-buy-bar]]:pb-[calc(4rem+env(safe-area-inset-bottom))]">
        <Providers>{children}</Providers>
        <Toaster />
      </body>
    </html>
  );
}
