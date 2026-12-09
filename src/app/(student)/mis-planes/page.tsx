import type { Metadata } from "next";

import { MyPlansView } from "@/features/student";
import { Container } from "@/shared/ui/container";

export const metadata: Metadata = { title: "Mis planes · Nexora Fit" };

export default function MisPlanesPage() {
  return (
    <Container className="py-8 md:py-12">
      <MyPlansView />
    </Container>
  );
}
