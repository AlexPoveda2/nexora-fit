import type { Metadata } from "next";

import { TechniquesView } from "@/features/student";
import { Container } from "@/shared/ui/container";

export const metadata: Metadata = { title: "Técnicas · Nexora Fit" };

export default async function TecnicasPage({ params }: { params: Promise<{ plan: string }> }) {
  const { plan } = await params;
  return (
    <Container className="py-8 md:py-12">
      <TechniquesView slug={plan} />
    </Container>
  );
}
