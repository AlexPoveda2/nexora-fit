import type { Metadata } from "next";

import { LegalDocument } from "@/shared/ui/legal-document";

import { LEGAL_DOCUMENTS, legalMetadata } from "../legal-documents";

// Política de tratamiento de datos (Ley 1581 de 2012, planeación §13): correo, nombre, celular y
// los datos de salud del cuestionario.
const legal = LEGAL_DOCUMENTS.privacy;

export const metadata: Metadata = legalMetadata(legal);

export default function PrivacyPage() {
  return <LegalDocument title={legal.title} content={legal.content} />;
}
