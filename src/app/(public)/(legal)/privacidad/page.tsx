import type { Metadata } from "next";

import { LegalDocument } from "@/shared/ui/legal-document";

import { LEGAL_DOCUMENTS, legalMetadata } from "../legal-documents";

// Política de tratamiento de datos (Ley 1581 de 2012, planeación §13): correo, nombre, celular,
// los datos de salud del cuestionario y la ubicación aproximada de cada compra (país y ciudad,
// sacados de la IP al comprar, solo para las estadísticas de ventas; la IP no se guarda: back
// `politicas.md` `DAT-1`, issue #220).
const legal = LEGAL_DOCUMENTS.privacy;

export const metadata: Metadata = legalMetadata(legal);

export default function PrivacyPage() {
  return <LegalDocument title={legal.title} content={legal.content} />;
}
