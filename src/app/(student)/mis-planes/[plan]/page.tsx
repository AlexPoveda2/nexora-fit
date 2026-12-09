import type { Metadata } from "next";

import { PlanView } from "@/features/student";
import { Container } from "@/shared/ui/container";

export const metadata: Metadata = { title: "Mi plan · Nexora Fit" };

export default async function MiPlanPage({ params }: { params: Promise<{ plan: string }> }) {
  const { plan } = await params;
  return (
    <Container className="max-w-3xl py-8 md:py-12">
      <PlanView slug={plan} />
    </Container>
  );
}
