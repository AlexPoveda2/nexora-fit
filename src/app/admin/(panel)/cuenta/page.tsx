import type { Metadata } from "next";

import { AdminAccountView } from "@/features/admin/auth";

export const metadata: Metadata = { title: "Mi cuenta · Panel · Nexora Fit" };

export default function AdminAccountPage() {
  return <AdminAccountView />;
}
