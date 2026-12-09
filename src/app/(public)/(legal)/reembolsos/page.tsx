import type { Metadata } from "next";

import { LegalDocument } from "@/shared/ui/legal-document";

import { LEGAL_DOCUMENTS, legalMetadata } from "../legal-documents";

// Política de reembolsos (planeación §13): contenido digital ya consumido y derecho de retracto
// (Ley 1480).
const legal = LEGAL_DOCUMENTS.refunds;

export const metadata: Metadata = legalMetadata(legal);

export default function RefundsPage() {
  return <LegalDocument title={legal.title} content={legal.content} />;
}
