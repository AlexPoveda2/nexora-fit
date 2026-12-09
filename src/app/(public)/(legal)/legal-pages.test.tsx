import { render, screen } from "@testing-library/react";
import type { Metadata } from "next";
import type { ComponentType } from "react";

import * as healthNotice from "./aviso-salud/page";
import { legalMetadata } from "./legal-documents";
import * as privacy from "./privacidad/page";
import * as refunds from "./reembolsos/page";
import * as terms from "./terminos/page";

type LegalModule = { default: ComponentType; metadata: Metadata };

const pages: [string, LegalModule, string][] = [
  ["/terminos", terms, "Términos y condiciones"],
  ["/privacidad", privacy, "Tratamiento de datos personales"],
  ["/reembolsos", refunds, "Política de reembolsos"],
  ["/aviso-salud", healthNotice, "Aviso de salud"],
];

it.each(pages)("%s: título y aviso de texto pendiente, sin indexar", (path, page, title) => {
  const Page = page.default;
  render(<Page />);

  expect(screen.getByRole("heading", { level: 1, name: title })).toBeInTheDocument();
  expect(screen.getByRole("note")).toHaveTextContent("Texto pendiente de Sam");
  expect(page.metadata).toMatchObject({
    title: `${title} · Nexora Fit`,
    alternates: { canonical: path },
    openGraph: { title: `${title} · Nexora Fit` },
    robots: { index: false, follow: false },
  });
});

it("con el texto definitivo la página se puede indexar", () => {
  const metadata = legalMetadata({
    path: "/terminos",
    title: "Términos y condiciones",
    description: "d",
    content: "Texto validado.",
  });

  expect(metadata.robots).toBeUndefined();
});
