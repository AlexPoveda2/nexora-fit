import type { Metadata } from "next";

import { ProductsList } from "@/features/admin/products";

export const metadata: Metadata = { title: "Productos · Panel · Nexora Fit" };

// La lista se pide en el cliente con la cookie del panel (la API no se llama desde el servidor).
export default function AdminProductsPage() {
  return <ProductsList />;
}
