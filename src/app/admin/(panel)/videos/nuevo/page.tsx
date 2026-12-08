import type { Metadata } from "next";

import { NewVideoView } from "@/features/admin/videos";

export const metadata: Metadata = { title: "Registrar video · Panel · Nexora Fit" };

export default function NewVideoPage() {
  return <NewVideoView />;
}
