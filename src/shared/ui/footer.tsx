import Link from "next/link";

import { Container } from "@/shared/ui/container";

// Siempre oscuro, sin importar el tema de la página (spec Footer del design system).
// La cuenta de Instagram es provisional hasta que Sam la confirme (planeación front §8).
// Cada enlace es un objetivo táctil de 44 px de alto (min-h-11, docs/UX.md del design system):
// sin eso medían 20 px y en el celular era fácil tocar el de al lado (#112).
const LINK = "hover:text-foreground inline-flex min-h-11 items-center";

const LEGAL_LINKS = [
  { href: "/terminos", label: "Términos" },
  { href: "/privacidad", label: "Privacidad" },
  { href: "/reembolsos", label: "Reembolsos" },
  { href: "/aviso-salud", label: "Aviso de salud" },
];

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="dark border-border bg-background text-foreground border-t">
      <Container className="text-muted-foreground flex flex-col items-center gap-2 py-6 text-sm sm:flex-row sm:justify-between">
        <a
          href="https://instagram.com/nexorafit"
          target="_blank"
          rel="noopener noreferrer"
          className={LINK}
        >
          Instagram
        </a>

        <nav className="flex flex-wrap items-center justify-center gap-x-4">
          {LEGAL_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className={LINK}>
              {link.label}
            </Link>
          ))}
          <Link href="/acceder" className={LINK}>
            Ya tengo código
          </Link>
        </nav>

        <p>© {year} Nexora Fit</p>
      </Container>
    </footer>
  );
}
