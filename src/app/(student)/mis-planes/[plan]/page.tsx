import type { Metadata } from "next";

import { PlanView } from "@/features/student";
import { parseLevelParam } from "@/shared/domain/purchase-levels";
import { Container } from "@/shared/ui/container";

export const metadata: Metadata = { title: "Mi plan · Nexora Fit" };

export default async function MiPlanPage({
  params,
  searchParams,
}: {
  params: Promise<{ plan: string }>;
  searchParams: Promise<{ nivel?: string | string[] }>;
}) {
  const { plan } = await params;
  // `?nivel=basico|intermedio` abre ese nivel (la tarjeta de ese nivel en «Mis planes»).
  const { nivel } = await searchParams;
  return (
    <Container className="py-8 md:py-12">
      <PlanView slug={plan} initialLevel={parseLevelParam(nivel)} />
    </Container>
  );
}
