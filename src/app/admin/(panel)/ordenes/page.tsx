import type { Metadata } from "next";
import { Suspense } from "react";

import { OrdersList } from "@/features/admin/orders";

export const metadata: Metadata = { title: "Ventas · Panel · Nexora Fit" };

// Los filtros salen de la URL (useSearchParams): sin Suspense, `next build` no puede pre-generar
// la página.
export default function AdminOrdersPage() {
  return (
    <Suspense>
      <OrdersList />
    </Suspense>
  );
}
