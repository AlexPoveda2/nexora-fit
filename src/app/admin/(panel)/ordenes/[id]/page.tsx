import type { Metadata } from "next";

import { OrderDetailView } from "@/features/admin/orders";

type OrderPageProps = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Orden · Ventas · Panel · Nexora Fit" };

// El detalle se pide en el cliente con la cookie del panel (la API no se llama desde el servidor).
export default async function OrderPage({ params }: OrderPageProps) {
  const { id } = await params;
  return <OrderDetailView id={id} />;
}
