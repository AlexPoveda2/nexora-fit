import type { Metadata } from "next";

import { LegalDocument } from "@/shared/ui/legal-document";

import { LEGAL_DOCUMENTS, legalMetadata } from "../legal-documents";

// Aviso de salud (planeación §13): consultar a un médico antes de empezar.
const legal = LEGAL_DOCUMENTS.healthNotice;

export const metadata: Metadata = legalMetadata(legal);

export default function HealthNoticePage() {
  return <LegalDocument title={legal.title} content={legal.content} />;
}
