import type { Metadata } from "next";

import { QuestionnaireView } from "@/features/student";
import { Container } from "@/shared/ui/container";

export const metadata: Metadata = { title: "Cuestionario · Nexora Fit" };

export default function CuestionarioPage() {
  return (
    <Container className="py-8 md:py-12">
      <QuestionnaireView />
    </Container>
  );
}
