import type { Metadata } from "next";

import { LegalDocument } from "@/shared/ui/legal-document";

import { LEGAL_DOCUMENTS, legalMetadata } from "../legal-documents";

// Términos y condiciones (planeación §13): acceso personal e intransferible, límite de
// dispositivos, duración del acceso y prohibición de redistribuir el contenido.
const legal = LEGAL_DOCUMENTS.terms;

export const metadata: Metadata = legalMetadata(legal);

export default function TermsPage() {
  return <LegalDocument title={legal.title} content={legal.content} />;
}
