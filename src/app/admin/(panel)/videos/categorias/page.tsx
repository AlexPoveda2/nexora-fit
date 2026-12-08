import type { Metadata } from "next";

import { CategoryManager } from "@/features/admin/videos";

export const metadata: Metadata = { title: "Categorías de video · Panel · Nexora Fit" };

export default function VideoCategoriesPage() {
  return <CategoryManager />;
}
