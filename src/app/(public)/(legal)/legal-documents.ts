import type { Metadata } from "next";
import type { ReactNode } from "react";

import { publicPageMetadata } from "../page-metadata";

type LegalDocumentEntry = {
  path: string;
  title: string;
  description: string;
  /**
   * El texto validado por contador o abogado (planeación §13), o `null` mientras Sam no lo
   * entregue. Es lo único que se cambia al llegar el texto: de aquí salen el aviso de la página,
   * el noindex y si entra al sitemap.
   */
  content: ReactNode | null;
};

// Las 4 páginas legales (TF-62). Lo que cada una debe cubrir (planeación §13) va en su page.tsx.
export const LEGAL_DOCUMENTS = {
  terms: {
    path: "/terminos",
    title: "Términos y condiciones",
    description: "Términos y condiciones de uso de los planes de Nexora Fit.",
    content: null,
  },
  privacy: {
    path: "/privacidad",
    title: "Tratamiento de datos personales",
    description: "Cómo trata Nexora Fit tus datos personales.",
    content: null,
  },
  refunds: {
    path: "/reembolsos",
    title: "Política de reembolsos",
    description: "Política de reembolsos de Nexora Fit.",
    content: null,
  },
  healthNotice: {
    path: "/aviso-salud",
    title: "Aviso de salud",
    description: "Aviso de salud antes de empezar un plan de Nexora Fit.",
    content: null,
  },
} satisfies Record<string, LegalDocumentEntry>;

export const isPendingLegal = (document: LegalDocumentEntry) => document.content === null;

/** Metadata pública de la página; con el texto pendiente, además noindex. */
export function legalMetadata(document: LegalDocumentEntry): Metadata {
  const metadata = publicPageMetadata({
    title: `${document.title} · Nexora Fit`,
    description: document.description,
    path: document.path,
  });
  return isPendingLegal(document)
    ? { ...metadata, robots: { index: false, follow: false } }
    : metadata;
}
