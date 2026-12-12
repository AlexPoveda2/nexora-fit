import Link from "next/link";

import { INSTAGRAM_URL, LANDING_SECTIONS } from "@/shared/lib/site-links";
import { Container } from "@/shared/ui/container";

// Siempre oscuro, sin importar el tema de la página (spec Footer del design system).
// Arriba la marca y las secciones de la landing (con `/#…`, sirven desde cualquier página);
// abajo los textos legales, Instagram y el año. Con `variant="legal"` (en /acceder) solo va la
// franja de abajo.
// Cada enlace es un objetivo táctil de 44 px de alto (min-h-11, docs/UX.md del design system):
// sin eso medían 20 px y en el celular era fácil tocar el de al lado (#112).
const LINK = "hover:text-foreground inline-flex min-h-11 items-center";

const LEGAL_LINKS = [
  { href: "/terminos", label: "Términos" },
  { href: "/privacidad", label: "Privacidad" },
  { href: "/reembolsos", label: "Reembolsos" },
  { href: "/aviso-salud", label: "Aviso de salud" },
];

export function Footer({ variant = "full" }: { variant?: "full" | "legal" }) {
  const year = new Date().getFullYear();

  return (
    <footer className="dark border-border bg-background text-foreground border-t">
      {variant === "full" ? <SectionsBand /> : null}
      <LegalBand year={year} bordered={variant === "full"} />
    </footer>
  );
}

function SectionsBand() {
  return (
    <Container className="flex flex-col gap-6 py-10 md:flex-row md:items-start md:justify-between">
      <div>
        <p className="font-display text-2xl tracking-wide uppercase">Nexora Fit</p>
        <p className="text-muted-foreground mt-1 text-sm">
          Entrenamiento online · desde cualquier lugar
        </p>
      </div>

      <nav aria-label="Secciones" className="text-muted-foreground text-sm">
        <ul className="flex flex-wrap gap-x-5">
          {LANDING_SECTIONS.map((section) => (
            <li key={section.href}>
              <Link href={section.href} className={LINK}>
                {section.label}
              </Link>
            </li>
          ))}
          <li>
            <Link href="/acceder" className={LINK}>
              Ya tengo código
            </Link>
          </li>
        </ul>
      </nav>
    </Container>
  );
}

/** Términos, privacidad, reembolsos, aviso de salud, Instagram y el año. */
function LegalBand({ year, bordered }: { year: number; bordered: boolean }) {
  return (
    <div className={bordered ? "border-border border-t" : undefined}>
      <Container className="text-muted-foreground flex flex-col gap-2 py-4 text-sm sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Legal">
          <ul className="flex flex-wrap gap-x-4">
            {LEGAL_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={LINK}>
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className={LINK}>
                Instagram
              </a>
            </li>
          </ul>
        </nav>
        <p>© {year} Nexora Fit</p>
      </Container>
    </div>
  );
}
